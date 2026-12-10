import { Type, type FunctionDeclaration } from '@google/genai';
import { desc, eq, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  lessons,
  materials,
  pickupRequests,
  pickups,
  pointsLedger,
  recyclers,
} from '../db/schema.ts';
import {
  rankLessonsByQuery,
  validateNavigationScreen,
  type SearchableLessonRecord,
} from '../lib/kasaRules.ts';
import { formatUgx, getUserLevel } from '../lib/takaRules.ts';
import type { KasaAction } from '../types/taka.ts';

export interface KasaSessionProfile {
  id: number;
  role: string;
  area: string;
  points: number;
  fullName: string;
}

export const KASA_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'navigate_to',
    description:
      'Return an allowed in-app route button so the user can jump directly to a Kasasiro Connect screen.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        screen: {
          type: Type.STRING,
          description:
            'Allowed screen ID: pickups | pickup_wizard | recyclers | learn | rewards | impact | auth',
        },
      },
      required: ['screen'],
    },
  },
  {
    name: 'get_my_pickups',
    description:
      'Fetch pickup summary strictly for the signed-in user session. Never exposes household phone numbers or exact addresses to collectors or recyclers.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'get_my_points',
    description:
      'Fetch the signed-in user points balance, tier (Seedling, Sorter, Eco Champion), and recent points activity.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'search_lessons',
    description:
      'Search the Kasasiro Connect waste sorting guide (lessons table) by item or waste category.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Waste item or category, e.g. plastic bottle, matooke, battery, glass.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'find_recyclers',
    description:
      'Find verified Kampala recyclers and their UGX/kg buying prices by material and optional Kampala area.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        material: {
          type: Type.STRING,
          description: 'Optional waste type: plastic | paper | glass | metal | organic | ewaste',
        },
        area: {
          type: Type.STRING,
          description: 'Optional Kampala area: Wandegeya | Kikoni | Ntinda | Makindye | Nakawa',
        },
      },
    },
  },
];

function safeParseList(jsonText: string): string[] {
  try {
    const parsed = JSON.parse(jsonText);
    return Array.isArray(parsed) ? parsed.map((v) => String(v)) : [];
  } catch {
    return [];
  }
}

export interface KasaToolExecutionContext {
  profile: KasaSessionProfile | null;
  language: 'en' | 'lg';
}

export interface KasaToolExecutionOutcome {
  result: Record<string, unknown>;
  action?: KasaAction;
  sortingMiss?: boolean;
  topicHint?: string;
}

export async function executeKasaTool(
  name: string,
  args: Record<string, unknown> | undefined,
  ctx: KasaToolExecutionContext,
): Promise<KasaToolExecutionOutcome> {
  if (name === 'navigate_to') {
    const action = validateNavigationScreen(args?.screen, ctx.language);
    if (!action) {
      return {
        result: { ok: false, error: 'Route not allowed.' },
        topicHint: 'navigation',
      };
    }
    return {
      result: { ok: true, screen: action.screen, label: action.label },
      action,
      topicHint: 'navigation',
    };
  }

  if (name === 'get_my_points') {
    if (!ctx.profile) {
      return {
        result: {
          signedIn: false,
          message: 'User is not signed in. Invite them to sign in first.',
        },
        action: validateNavigationScreen('auth', ctx.language) ?? undefined,
        topicHint: 'account',
      };
    }

    const recent = await db
      .select({
        delta: pointsLedger.delta,
        reason: pointsLedger.reason,
        category: pointsLedger.category,
      })
      .from(pointsLedger)
      .where(eq(pointsLedger.profileId, ctx.profile.id))
      .orderBy(desc(pointsLedger.createdAt))
      .limit(3);

    const level = getUserLevel(ctx.profile.points);
    return {
      result: {
        signedIn: true,
        points: ctx.profile.points,
        level: level.level,
        nextLevel: level.nextLevel,
        pointsToNext: level.pointsToNext,
        recentActivity: recent,
      },
      topicHint: 'account',
    };
  }

  if (name === 'get_my_pickups') {
    if (!ctx.profile) {
      return {
        result: {
          signedIn: false,
          message: 'User is not signed in. Invite them to sign in first.',
        },
        action: validateNavigationScreen('auth', ctx.language) ?? undefined,
        topicHint: 'account',
      };
    }

    if (ctx.profile.role === 'household' || ctx.profile.role === 'admin') {
      const rows = await db
        .select({
          id: pickupRequests.id,
          wasteType: pickupRequests.wasteType,
          estimatedKg: pickupRequests.estimatedKg,
          area: pickupRequests.area,
          preferredTime: pickupRequests.preferredTime,
          isSorted: pickupRequests.isSorted,
          status: pickupRequests.status,
          actualKg: pickups.actualKg,
          pointsAwarded: pickups.pointsAwarded,
        })
        .from(pickupRequests)
        .leftJoin(pickups, eq(pickups.requestId, pickupRequests.id))
        .where(eq(pickupRequests.householdId, ctx.profile.id))
        .orderBy(desc(pickupRequests.createdAt))
        .limit(5);

      return {
        result: {
          signedIn: true,
          role: ctx.profile.role,
          pickups: rows,
        },
        topicHint: 'account',
      };
    }

    if (ctx.profile.role === 'collector') {
      // Strictly omit household phone numbers, names, and parishNote / street addresses
      const rows = await db
        .select({
          id: pickupRequests.id,
          wasteType: pickupRequests.wasteType,
          estimatedKg: pickupRequests.estimatedKg,
          area: pickupRequests.area,
          preferredTime: pickupRequests.preferredTime,
          isSorted: pickupRequests.isSorted,
          status: pickupRequests.status,
          collectorId: pickups.collectorId,
          actualKg: pickups.actualKg,
        })
        .from(pickupRequests)
        .leftJoin(pickups, eq(pickups.requestId, pickupRequests.id))
        .where(
          or(
            eq(pickupRequests.status, 'open'),
            eq(pickups.collectorId, ctx.profile.id),
          ),
        )
        .orderBy(desc(pickupRequests.createdAt))
        .limit(6);

      return {
        result: {
          signedIn: true,
          role: 'collector',
          privacyNote: 'Household phone numbers and exact addresses are omitted.',
          jobs: rows.map((r) => ({
            id: r.id,
            wasteType: r.wasteType,
            estimatedKg: r.estimatedKg,
            area: r.area,
            preferredTime: r.preferredTime,
            status: r.status,
            assignedToMe: r.collectorId === ctx.profile!.id,
            actualKg: r.actualKg,
          })),
        },
        topicHint: 'account',
      };
    }

    // Recycler role: aggregated open counts by area only (zero household PII or addresses)
    const openRows = await db
      .select({
        area: pickupRequests.area,
        wasteType: pickupRequests.wasteType,
        status: pickupRequests.status,
      })
      .from(pickupRequests)
      .where(eq(pickupRequests.status, 'open'))
      .limit(20);

    return {
      result: {
        signedIn: true,
        role: 'recycler',
        openRequestsInArea: openRows.filter(
          (r) => r.area.toLowerCase() === ctx.profile!.area.toLowerCase(),
        ).length,
        totalOpenAcrossKampala: openRows.length,
        privacyNote: 'Household contact details and addresses are not shared.',
      },
      topicHint: 'account',
    };
  }

  if (name === 'search_lessons') {
    const query = typeof args?.query === 'string' ? args.query : '';
    const dbLessons = await db.select().from(lessons).orderBy(lessons.sortOrder);
    const searchable: SearchableLessonRecord[] = dbLessons.map((l) => ({
      id: l.id,
      slug: l.slug,
      wasteType: l.wasteType,
      title: l.title,
      titleLg: l.titleLg,
      summary: l.summary,
      dos: safeParseList(l.dosJson),
      donts: safeParseList(l.dontsJson),
      whereItGoes: l.whereItGoes,
      pointsReward: l.pointsReward,
    }));

    const ranked = rankLessonsByQuery(searchable, query);
    return {
      result: {
        foundExact: ranked.foundExact,
        matches: ranked.matches,
        closestLesson: ranked.closest,
      },
      sortingMiss: !ranked.foundExact,
      topicHint: 'sorting',
    };
  }

  if (name === 'find_recyclers') {
    const materialFilter =
      typeof args?.material === 'string' ? args.material.trim().toLowerCase() : '';
    const areaFilter = typeof args?.area === 'string' ? args.area.trim().toLowerCase() : '';

    const allRecyclers = await db.select().from(recyclers).orderBy(recyclers.name);
    const allMaterials = await db.select().from(materials);

    const results = allRecyclers
      .filter((r) => !areaFilter || r.area.toLowerCase().includes(areaFilter))
      .map((r) => {
        const mats = allMaterials
          .filter(
            (m) =>
              m.recyclerId === r.id &&
              (!materialFilter || m.wasteType.toLowerCase().includes(materialFilter)),
          )
          .map((m) => ({
            wasteType: m.wasteType,
            pricePerKg: formatUgx(m.pricePerKgUgx),
            minKg: m.minKg,
          }));
        return {
          name: r.name,
          area: r.area,
          hours: r.hours,
          verified: r.verified,
          materials: mats,
        };
      })
      .filter((r) => !materialFilter || r.materials.length > 0)
      .slice(0, 5);

    return {
      result: {
        recyclers: results,
        count: results.length,
      },
      topicHint: 'recyclers',
    };
  }

  return {
    result: { ok: false, error: `Unknown tool: ${name}` },
  };
}
