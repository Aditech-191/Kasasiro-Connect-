import { useState, type FormEvent } from 'react';
import { Factory, Home, Phone } from 'lucide-react';
import { KAMPALA_AREAS, type UserRole } from '../lib/takaRules';
import type { Profile } from '../types/taka';
import { BodaIcon, Button, Modal } from './ui';

interface AuthPanelProps {
  isOpen: boolean;
  currentProfile: Profile | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onDemoLogin: (demoKey: 'household' | 'collector' | 'recycler') => Promise<void>;
  onPhoneQuickStart: (payload: {
    phone: string;
    fullName: string;
    role: 'household' | 'collector' | 'recycler';
    area: string;
  }) => Promise<void>;
  onGoogleLogin: () => Promise<void>;
  onUpdateProfile: (updates: {
    fullName: string;
    phone: string;
    role: UserRole;
    area: string;
    language: 'en' | 'lg';
  }) => Promise<void>;
  onLogout: () => Promise<void>;
}

const ROLE_OPTIONS: Array<{
  key: 'household' | 'collector' | 'recycler';
  title: string;
  subtitle: string;
  demoPerson: string;
  area: string;
  icon: typeof Home;
}> = [
  {
    key: 'household',
    title: 'Household / Business',
    subtitle: 'Send sorted waste & earn perks',
    demoPerson: 'Sarah Namukasa',
    area: 'Wandegeya',
    icon: Home,
  },
  {
    key: 'collector',
    title: 'Collector',
    subtitle: 'Pick up nearby bags & deliver',
    demoPerson: 'Moses Kato',
    area: 'Kikoni',
    icon: BodaIcon as unknown as typeof Home,
  },
  {
    key: 'recycler',
    title: 'Recycler',
    subtitle: 'Buy sorted materials per kg',
    demoPerson: 'Kampala Green Plastics',
    area: 'Nakawa',
    icon: Factory,
  },
];

export function AuthPanel({
  isOpen,
  currentProfile,
  busy,
  error,
  onClose,
  onDemoLogin,
  onPhoneQuickStart,
  onGoogleLogin,
  onUpdateProfile,
  onLogout,
}: AuthPanelProps) {
  const [selectedRole, setSelectedRole] = useState<'household' | 'collector' | 'recycler'>(
    (currentProfile?.role as 'household' | 'collector' | 'recycler') || 'household',
  );
  const [phoneInput, setPhoneInput] = useState(currentProfile?.phone || '');
  const [nameInput, setNameInput] = useState(currentProfile?.fullName || '');
  const [areaInput, setAreaInput] = useState(currentProfile?.area || 'Wandegeya');
  const [language, setLanguage] = useState<'en' | 'lg'>(currentProfile?.language || 'en');
  const [phoneError, setPhoneError] = useState<string | null>(null);

  const handlePhoneSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPhoneError(null);
    const digits = phoneInput.replace(/\D/g, '');
    if (digits.length < 9) {
      setPhoneError('Enter a valid Ugandan phone number (e.g. 0772 123 456).');
      return;
    }
    await onPhoneQuickStart({
      phone: phoneInput.trim(),
      fullName: nameInput.trim(),
      role: selectedRole,
      area: areaInput,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={currentProfile ? 'Account & Role Settings' : 'Join Kasasiro Connect'}
      subtitle={
        currentProfile
          ? 'Switch roles, update your parish, or preview Luganda labels.'
          : 'Pick your role and enter your Uganda phone number — or tap a Kampala demo.'
      }
    >
      <div className="space-y-5">
        {(error || phoneError) && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-[#FCECE5] dark:bg-orange-950/60 border border-[#D9622B] text-sm text-[#7C2D12] dark:text-orange-200"
          >
            {phoneError || error}
          </div>
        )}

        {/* Role Picker Cards */}
        <div>
          <span className="block text-xs font-semibold text-[#4B5563] dark:text-slate-400 mb-2">
            1. Choose Your Role
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {ROLE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = selectedRole === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setSelectedRole(opt.key);
                    if (!currentProfile) setAreaInput(opt.area);
                  }}
                  aria-pressed={active}
                  className={`text-left p-3.5 rounded-xl border transition-colors min-h-[48px] cursor-pointer ${
                    active
                      ? 'border-[#1B7F3B] bg-[#EAF6EE] dark:bg-emerald-950/50'
                      : 'border-[#DDE5D7] dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#1B7F3B]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Icon className="w-5 h-5 text-[#1B7F3B] dark:text-emerald-400" />
                    <span className="text-[11px] font-medium text-[#4B5563] dark:text-slate-400">
                      {opt.area}
                    </span>
                  </div>
                  <div className="font-display font-bold text-sm text-[#1F2937] dark:text-slate-100 mt-2">
                    {opt.title}
                  </div>
                  <p className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
                    {opt.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Phone-First Onboarding OR Profile Preferences */}
        {!currentProfile ? (
          <>
            <form onSubmit={handlePhoneSubmit} className="space-y-3 pt-2 border-t border-[#DDE5D7] dark:border-slate-800">
              <span className="block text-xs font-semibold text-[#4B5563] dark:text-slate-400">
                2. Phone-Number Quick Start
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="onboard-phone"
                    className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1"
                  >
                    Uganda Mobile Number
                  </label>
                  <input
                    id="onboard-phone"
                    type="tel"
                    placeholder="0772 123 456"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[#1F2937] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="onboard-area"
                    className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1"
                  >
                    Kampala Area
                  </label>
                  <select
                    id="onboard-area"
                    value={areaInput}
                    onChange={(e) => setAreaInput(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[#1F2937] dark:text-slate-100"
                  >
                    {KAMPALA_AREAS.map((a) => (
                      <option key={a.name} value={a.name}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label
                  htmlFor="onboard-name"
                  className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1"
                >
                  Your Name (Optional)
                </label>
                <input
                  id="onboard-name"
                  type="text"
                  placeholder="e.g. Sarah Namukasa"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[#1F2937] dark:text-slate-100"
                />
              </div>
              <Button type="submit" variant="accent" fullWidth disabled={busy}>
                <Phone className="w-4 h-4" aria-hidden="true" />
                {busy ? 'Starting...' : 'Continue with Phone Number'}
              </Button>
            </form>

            <div className="pt-4 border-t border-[#DDE5D7] dark:border-slate-800 space-y-2.5">
              <div className="text-xs font-semibold text-[#4B5563] dark:text-slate-400">
                Instant Demo Accounts &amp; Google Sign-In
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {ROLE_OPTIONS.map((opt) => (
                  <Button
                    key={opt.key}
                    variant="secondary"
                    disabled={busy}
                    onClick={() => onDemoLogin(opt.key)}
                    className="text-xs px-3"
                  >
                    Demo: {opt.key}
                  </Button>
                ))}
              </div>
              <Button variant="secondary" fullWidth disabled={busy} onClick={onGoogleLogin}>
                Continue with Google Account
              </Button>
            </div>
          </>
        ) : (
          <form
            className="space-y-4 pt-3 border-t border-[#DDE5D7] dark:border-slate-800"
            onSubmit={async (e) => {
              e.preventDefault();
              await onUpdateProfile({
                fullName: nameInput || currentProfile.fullName,
                phone: phoneInput || currentProfile.phone,
                role: selectedRole,
                area: areaInput || currentProfile.area,
                language,
              });
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="edit-profile-name"
                  className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1"
                >
                  Full Name
                </label>
                <input
                  id="edit-profile-name"
                  type="text"
                  value={nameInput || currentProfile.fullName}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[#1F2937] dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-profile-phone"
                  className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1"
                >
                  Phone / WhatsApp
                </label>
                <input
                  id="edit-profile-phone"
                  type="tel"
                  value={phoneInput || currentProfile.phone}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[#1F2937] dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="edit-profile-area"
                  className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1"
                >
                  Kampala Area
                </label>
                <select
                  id="edit-profile-area"
                  value={areaInput || currentProfile.area}
                  onChange={(e) => setAreaInput(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-[#1F2937] dark:text-slate-100"
                >
                  {KAMPALA_AREAS.map((a) => (
                    <option key={a.name} value={a.name}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className="block text-xs font-semibold text-[#1F2937] dark:text-slate-200 mb-1">
                  Language
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setLanguage('en')}
                    className={`min-h-[48px] rounded-xl border text-xs font-semibold cursor-pointer ${
                      language === 'en'
                        ? 'border-[#1B7F3B] bg-[#EAF6EE] dark:bg-emerald-950/60 text-[#1B7F3B] dark:text-emerald-300'
                        : 'border-[#D4DDD0] dark:border-slate-700 text-[#4B5563] dark:text-slate-300'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setLanguage('lg')}
                    className={`min-h-[48px] rounded-xl border text-xs font-semibold cursor-pointer ${
                      language === 'lg'
                        ? 'border-[#1B7F3B] bg-[#EAF6EE] dark:bg-emerald-950/60 text-[#1B7F3B] dark:text-emerald-300'
                        : 'border-[#D4DDD0] dark:border-slate-700 text-[#4B5563] dark:text-slate-300'
                    }`}
                  >
                    Luganda
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[#DDE5D7] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {ROLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    disabled={busy}
                    onClick={() => onDemoLogin(opt.key)}
                    className="min-h-[40px] px-3 rounded-lg border border-[#D4DDD0] dark:border-slate-700 text-xs font-semibold text-[#1F2937] dark:text-slate-200 hover:border-[#1B7F3B] cursor-pointer"
                  >
                    Demo {opt.key}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Button variant="ghost" disabled={busy} onClick={onLogout} className="text-[#D9622B]">
                Sign out
              </Button>
              <Button type="submit" variant="primary" disabled={busy}>
                Save Changes
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
