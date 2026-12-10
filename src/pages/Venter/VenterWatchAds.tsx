import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { GlassCard } from '../../components/ui/GlassCard';
import { toastSuccess, toastError } from '../../utils/toast';
import apiInstance from '../../api/apiInstance';

// ---------------------------------------------------------------------------
// AdSense banner — renders a Google display ad unit inside the ad player box.
// Replace the data-ad-* values with your real slot from adsense.google.com.
// ---------------------------------------------------------------------------
declare global { interface Window { adsbygoogle: unknown[] } }

// Each ad watch gets its own AdSenseBanner instance via the `key` prop,
// so a fresh <ins> element is created for every ad — AdSense requires a
// new element for each push() call; reusing the same element silently fails.
function AdSenseBanner({ onStatus }: { onStatus: (s: 'filled' | 'unfilled') => void }) {
  const insRef = useRef<HTMLModElement | null>(null);
  useEffect(() => {
    // Report whether Google actually filled the slot (data-ad-status), or give up after 8s
    const el = insRef.current;
    let done = false;
    const report = (st: 'filled' | 'unfilled') => { if (!done) { done = true; onStatus(st); } };
    const mo = new MutationObserver(() => {
      const st = el?.getAttribute('data-ad-status');
      if (st === 'filled') report('filled'); else if (st === 'unfilled') report('unfilled');
    });
    if (el) mo.observe(el, { attributes: true, attributeFilter: ['data-ad-status'] });
    const fail = setTimeout(() => report('unfilled'), 8000);
    // rAF + 50ms gives the browser time to paint the element at its real
    // dimensions before AdSense measures availableWidth.
    const raf = requestAnimationFrame(() => {
      const t = setTimeout(() => {
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
        } catch {}
      }, 100);
      return () => clearTimeout(t);
    });
    return () => { cancelAnimationFrame(raf); clearTimeout(fail); mo.disconnect(); };
  }, []); // runs once on mount — each new key= gives a fresh mount

  return (
    <ins
      ref={insRef}
      className="adsbygoogle"
      style={{ display: 'block', width: '100%', height: '250px' }}
      data-ad-client="ca-pub-2329497752967659"
      data-ad-slot="8315818647"
      data-ad-format="rectangle"
      data-full-width-responsive="false"
    />
  );
}

const AD_COUNT = 3;
// Web rewarded ads are paused until Google approves the ad account. Set to true to switch them back on.
const WEB_ADS_ENABLED: boolean = false;
const AD_DURATION = 30; // seconds per ad (simulated)
const STORAGE_KEY = 'ventally_ad_progress';

type RewardType = 'voice' | 'chat';

function getStoredProgress(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    // reset progress if it's from a previous day
    const today = new Date().toDateString();
    if (parsed.date !== today) return 0;
    return Math.min(parsed.watched ?? 0, AD_COUNT);
  } catch {
    return 0;
  }
}

function saveProgress(watched: number) {
  if (watched > 0) apiInstance.post('ads/progress').catch(() => {}); // count it on the server too
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      watched,
      date: new Date().toDateString(),
    }));
  } catch {}
}

export const VenterWatchAds = () => {
  const navigate = useNavigate();
  const [adsWatched, setAdsWatched] = useState(() => getStoredProgress());
  const [watching, setWatching] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [showRewardChoice, setShowRewardChoice] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [adStatus, setAdStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  // Progress lives on the server so every device sees the same count
  useEffect(() => {
    apiInstance.get('ads/progress').then(res => {
      const n = Number(res.data?.watched);
      if (!Number.isNaN(n)) setAdsWatched(Math.min(n, AD_COUNT));
    }).catch(() => {});
  }, []);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const allDone = adsWatched >= AD_COUNT;
  // True only if user just finished watching in this session (not restored from storage)
  const [completedThisSession, setCompletedThisSession] = useState(false);

  useEffect(() => {
    if (allDone && !rewardClaimed && completedThisSession) {
      setShowRewardChoice(true);
    }
  }, [adsWatched, completedThisSession]);

  const startAd = () => {
    if (watching || allDone) return;
    setAdStatus('loading');
    setAttempt(a => a + 1);
    setWatching(true);
  };

  const retryAd = () => {
    setAdStatus('loading');
    setAttempt(a => a + 1);
  };

  // The countdown only starts once an ad has actually loaded
  const beginCountdown = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setCountdown(AD_DURATION);
    timerRef.current = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          setWatching(false);
          const next = adsWatched + 1;
          setAdsWatched(next);
          saveProgress(next);
          if (next >= AD_COUNT) setCompletedThisSession(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  const claimReward = async (type: RewardType) => {
    setClaiming(true);
    try {
      await apiInstance.post('ads/claim-reward', { rewardType: type });
      setRewardClaimed(true);
      setShowRewardChoice(false);
      saveProgress(0); // reset for tomorrow
      toastSuccess(type === 'voice' ? '5 free voice minutes added to your Wallet!' : '20 free chat messages added to your Wallet!');
      setTimeout(() => navigate('/venter'), 1800);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      if (err?.response?.status === 409) {
        // Already claimed today — still navigate away cleanly
        toastError(msg || 'You already claimed your reward today. Come back tomorrow!');
        saveProgress(0);
        setTimeout(() => navigate('/venter'), 2000);
      } else {
        toastError(msg || 'Could not claim reward — please try again.');
      }
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="page-wrapper page-wrapper--wide animate-fade-in">
      <PageHeader
        title="Free session"
        subtitle={WEB_ADS_ENABLED ? "Watch 3 short ads to unlock 5 free minutes or 20 chat messages" : "Earn free minutes by watching ads in the Ventally app"}
        onBack={() => navigate(-1)}
      />

      {/* Progress bar */}
      {WEB_ADS_ENABLED && (
      <GlassCard bordered padding="lg" className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-white/50 mb-4">Your progress today</p>
        <div className="flex items-center gap-3 mb-4">
          {Array.from({ length: AD_COUNT }).map((_, i) => (
            <div
              key={i}
              className="flex-1 h-2.5 rounded-full overflow-hidden"
              style={{ background: 'rgba(255,255,255,0.08)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: i < adsWatched ? '100%' : '0%',
                  background: i < adsWatched ? 'linear-gradient(90deg,#7c3aed,#a855f7)' : 'transparent',
                }}
              />
            </div>
          ))}
        </div>
        <p className="text-sm text-white/70">
          {adsWatched === 0 && 'Watch 3 ads to earn your free session reward.'}
          {adsWatched === 1 && '1 of 3 done — 2 more to go!'}
          {adsWatched === 2 && '2 of 3 done — almost there!'}
          {adsWatched >= 3 && !rewardClaimed && completedThisSession && '🎉 All 3 watched — choose your reward below!'}
          {adsWatched >= 3 && !rewardClaimed && !completedThisSession && '✅ You already earned today\'s reward — come back tomorrow!'}
          {rewardClaimed && '✅ Reward added to your Wallet!'}
        </p>
      </GlassCard>
      )}

      {/* Already completed today — no reward to show, no ads to watch */}
      {allDone && !rewardClaimed && !completedThisSession && (
        <GlassCard bordered padding="lg" className="mb-6 text-center">
          <div className="text-4xl mb-3">🌙</div>
          <h3 className="text-white font-bold text-lg mb-2">You're all done for today</h3>
          <p className="text-white/55 text-sm mb-5">You've already earned your free session reward today. Come back tomorrow to earn again.</p>
          <button
            onClick={() => navigate('/venter')}
            className="text-primary text-sm font-semibold hover:underline"
          >
            Back to home
          </button>
        </GlassCard>
      )}

      {/* Web ads are paused: point people to the app */}
      {!WEB_ADS_ENABLED && (
        <GlassCard bordered padding="lg" className="mb-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-primary/20 flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">📱</span>
          </div>
          <h3 className="text-white font-bold text-lg mb-2">Earn free minutes in the Ventally app</h3>
          <p className="text-white/55 text-sm mb-6">Watching ads for free minutes is available in the Ventally app for now. Open the app, go to Free session and watch 3 short ads.</p>
          <Button variant="primary" onClick={() => navigate('/venter')} fullWidth>Back to home</Button>
        </GlassCard>
      )}

      {/* Ad player area */}
      {WEB_ADS_ENABLED && !allDone && !rewardClaimed && (
        <GlassCard bordered padding="lg" className="mb-6 text-center">
          {/* AdSense unit — only mounted while watching; key=adsWatched
              forces a fresh <ins> element for each new ad, which is
              required because AdSense won't re-fill a used element */}
          {watching && adStatus !== 'failed' && (
            <div
              className="w-full rounded-2xl mb-4 overflow-hidden"
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.08)',
                minHeight: 250,
              }}
            >
              <AdSenseBanner
                key={`${adsWatched}-${attempt}`}
                onStatus={(st) => { if (st === 'filled') { setAdStatus('ready'); beginCountdown(); } else { setAdStatus('failed'); } }}
              />
            </div>
          )}

          {watching && adStatus === 'loading' ? (
            <p className="text-white/60 text-sm">Loading ad…</p>
          ) : watching && adStatus === 'failed' ? (
            <>
              <p className="text-white text-sm font-semibold mb-1">The ad couldn't load</p>
              <p className="text-white/55 text-xs mb-4">Your progress is saved ({adsWatched} of {AD_COUNT} ads). Check your connection or turn off any ad blocker, then try again.</p>
              <Button variant="primary" onClick={retryAd} fullWidth>Retry</Button>
            </>
          ) : watching ? (
            <>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-white/40">Ad {adsWatched + 1} of {AD_COUNT} — please keep this page open</p>
                <p className="text-white font-bold text-lg tabular-nums">{countdown}s</p>
              </div>
              {/* Countdown progress bar */}
              <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.08)' }}>
                <div
                  className="h-full rounded-full transition-none"
                  style={{
                    width: `${((AD_DURATION - countdown) / AD_DURATION) * 100}%`,
                    background: 'linear-gradient(90deg,#7c3aed,#a855f7)',
                  }}
                />
              </div>
            </>
          ) : (
            <>
              <div className="w-16 h-16 rounded-2xl bg-primary/20 flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">🎬</span>
              </div>
              <h3 className="text-white font-bold text-lg mb-2">
                Ad {adsWatched + 1} of {AD_COUNT}
              </h3>
              <p className="text-white/55 text-sm mb-6">
                Each ad is about {AD_DURATION} seconds. You can pause and come back — your progress is saved.
              </p>
              <Button variant="primary" onClick={startAd} fullWidth>
                Watch Ad {adsWatched + 1} →
              </Button>
            </>
          )}
        </GlassCard>
      )}

      {/* Reward choice — only shown after completing in this session */}
      {showRewardChoice && !rewardClaimed && completedThisSession && (
        <GlassCard bordered padding="lg" className="mb-6">
          <div className="text-center mb-6">
            <div className="text-4xl mb-3">🎁</div>
            <h3 className="text-white font-bold text-xl mb-2">Choose your reward</h3>
            <p className="text-white/55 text-sm">Pick the session type you want to use first. Your reward is good for one session today.</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => claimReward('voice')}
              disabled={claiming}
              className="flex flex-col items-center gap-3 p-5 rounded-2xl transition-all hover:scale-[1.02] active:scale-100 disabled:opacity-60"
              style={{ background: 'rgba(124,58,237,0.15)', border: '1.5px solid rgba(167,139,250,0.35)' }}
            >
              <span className="text-3xl">📞</span>
              <div>
                <p className="text-white font-bold text-base">5 voice minutes</p>
                <p className="text-white/50 text-xs mt-0.5">Talk to a Support Guide</p>
              </div>
            </button>
            <button
              onClick={() => claimReward('chat')}
              disabled={claiming}
              className="flex flex-col items-center gap-3 p-5 rounded-2xl transition-all hover:scale-[1.02] active:scale-100 disabled:opacity-60"
              style={{ background: 'rgba(59,130,246,0.12)', border: '1.5px solid rgba(147,197,253,0.3)' }}
            >
              <span className="text-3xl">💬</span>
              <div>
                <p className="text-white font-bold text-base">20 chat messages</p>
                <p className="text-white/50 text-xs mt-0.5">Text at your own pace</p>
              </div>
            </button>
          </div>
        </GlassCard>
      )}

      {/* Reward claimed */}
      {rewardClaimed && (
        <GlassCard bordered padding="lg" className="mb-6 text-center">
          <div className="text-4xl mb-3">✅</div>
          <h3 className="text-white font-bold text-xl mb-2">Reward added!</h3>
          <p className="text-white/60 text-sm">Taking you back to your home screen…</p>
        </GlassCard>
      )}

      {/* How it works */}
      {WEB_ADS_ENABLED && !allDone && (
        <GlassCard padding="md">
          <p className="text-xs font-semibold text-white/50 uppercase tracking-widest mb-3">How it works</p>
          <div className="space-y-2.5">
            {[
              { n: '1', t: 'Watch 3 short ads (about 30 seconds each)' },
              { n: '2', t: 'Choose your reward: 5 voice minutes or 20 chat messages' },
              { n: '3', t: 'Start your session — no payment needed' },
              { n: '4', t: 'Come back tomorrow to earn again' },
            ].map(item => (
              <div key={item.n} className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-primary font-bold text-xs">{item.n}</span>
                </div>
                <p className="text-sm text-white/65">{item.t}</p>
              </div>
            ))}
          </div>
        </GlassCard>
      )}
    </div>
  );
};
