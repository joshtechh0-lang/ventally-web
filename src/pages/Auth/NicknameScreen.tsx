import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState } from '../../store/store';
import { updateUser, setUser, setIsVenter } from '../../store/slices/userSlice';
import { updateProfile } from '../../api';
import { setTokens } from '../../api/apiInstance';
import { useRoles } from '../../api/hooks/useRoles';
import { ArrowLeft } from 'lucide-react';
import { AuthPageFrame } from '../../components/ui/AuthPageFrame';
import { useAccountChangeFlow } from '../../hooks/useAccountChangeFlow';

export const NicknameScreen = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();

  const [nickname, setNickname] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Role comes from location state (passed from OTP) or Redux store
  const stateUserType = (location.state as any)?.userType || '';
  const reduxUser = useSelector((state: RootState) => state.user.user);
  const userType = stateUserType || reduxUser?.userType || reduxUser?.role || 'venter';
  const { isAccountChanging, resolve } = useAccountChangeFlow();
  const { updateAvailableRoles, switchRole } = useRoles();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nickname.trim().length < 3) {
      setError(t('Nickname.minimumLengthError', 'Nickname must be at least 3 characters long'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      const response = await updateProfile({ displayName: nickname.trim() });
      if ((response as any).success !== false) {
        dispatch(updateUser({ displayName: nickname.trim(), name: nickname.trim() }));

        const legacyAccountTypeChanging = (location.state as any)?.accountTypeChanging;
        const effectiveChanging = isAccountChanging || legacyAccountTypeChanging;

        // ── Role-based branching ──
        if (effectiveChanging) {
          // Add venter role then switch to it, then go to subscription plans
          await updateAvailableRoles({ rolesToAdd: ['venter'] });
          const switchRes = await switchRole({ targetRole: 'venter' });
          if (switchRes?.tokens) {
            await setTokens(switchRes.tokens.accessToken, switchRes.tokens.refreshToken);
          }
          if (switchRes?.user) {
            const updatedUser = { ...switchRes.user, role: switchRes.user.activeRole?.toLowerCase() as any };
            dispatch(setUser(updatedUser as Parameters<typeof setUser>[0]));
          }
          dispatch(setIsVenter(true));
          window.location.replace('/venter/home');
          return;
        } else if (userType === 'listener') {
          navigate('/signup/listener-training', { state: { userType } });
        } else {
          // Venter: profile questions removed from sign-up, go straight home
          navigate('/venter/home', { replace: true });
        }
      } else {
        setError((response as any)?.error || t('Common.error') || 'Failed to save');
      }
    } catch (err: any) {
      setError(err?.error || t('Common.error') || 'Failed to save');
    } finally {
      setLoading(false);
    }
  };

  const inner = (
    <>
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-white/80 hover:text-white transition-colors mb-6"
      >
        <ArrowLeft size={16} /> Back
      </button>

        <div className="text-center mb-12">
          <h1 className="text-xl font-bold text-white">
            {t('Nickname.title')}
          </h1>
        </div>

        <form onSubmit={handleSave} className="flex flex-col gap-12">
          <div className="flex-center">
            <input
              type="text"
              placeholder="e.g. SunflowerMoon"
              value={nickname}
              onChange={(e) => { setNickname(e.target.value.slice(0, 20)); setError(''); }}
              autoFocus
              maxLength={20}
              className="w-full bg-transparent border-none border-b-2 border-white/10 rounded-none text-[28px] text-center py-3 text-white outline-none focus:border-primary transition-colors"
            />
            <p className="text-xs text-white/40 text-center mt-2">{nickname.length}/20</p>
          </div>

          {error ? (
            <p className="text-sm text-error bg-error/8 border border-error/20 rounded-xl px-3 py-2 text-center">{error}</p>
          ) : null}

          <button
            type="submit"
            className="btn-primary w-full h-14 justify-center text-[17px] rounded-2xl"
            disabled={loading || nickname.trim().length < 3}
          >
            {loading ? '…' : t('Nickname.save')}
          </button>
        </form>
    </>
  );

  if (isAccountChanging) {
    return (
      <div className="page-wrapper animate-fade-in">
        <div className="max-w-md mx-auto w-full">{inner}</div>
      </div>
    );
  }

  return (
    <AuthPageFrame>
      <div className="auth-card animate-slide-up w-full max-w-md">{inner}</div>
    </AuthPageFrame>
  );
};
