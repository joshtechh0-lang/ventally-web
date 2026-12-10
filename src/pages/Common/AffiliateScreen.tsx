import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { GlassCard } from '../../components/ui/GlassCard';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { Input } from '../../components/ui/Input';
import { Link2, Copy, Check, TrendingUp, Users, DollarSign, Share2, User, Mail, MessageSquare, Plus, Minus } from 'lucide-react';
import apiInstance from '../../api/apiInstance';
import { toastSuccess, toastError } from '../../utils/toast';

export const AffiliateScreen = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', website: '', reason: '', instagram_link: '', tiktok_link: '', facebook_link: '', x_link: '' });
  const [socialOpen, setSocialOpen] = useState(false);

  useEffect(() => {
    // Get affiliate code from user profile
    apiInstance.get('user/profile')
      .then((res: any) => {
        const affiliateCode = res.data?.user?.affiliate_code;
        if (affiliateCode) {
          setCode(affiliateCode);
          return apiInstance.get(`affiliates/stats/${affiliateCode}`);
        }
      })
      .then((res: any) => {
        if (res?.data?.stats) setStats(res.data.stats);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const affiliateLink = code ? `https://ventally.app/signup?aff=${code}` : '';

  const handleCopy = () => {
    if (!affiliateLink) return;
    navigator.clipboard.writeText(affiliateLink);
    setCopied(true);
    toastSuccess('Affiliate link copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = () => {
    if (!affiliateLink) return;
    if (navigator.share) {
      navigator.share({
        title: 'Join Ventally',
        text: `Sign up on Ventally using my link!`,
        url: affiliateLink,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(affiliateLink);
      toastSuccess('Affiliate link copied!');
    }
  };

  const handleApply = async () => {
    if (!form.name || !form.email) return toastError('Name and email are required');
    if (!form.reason.trim()) return toastError('Please tell us how you would promote Ventally');
    setApplying(true);
    try {
      await apiInstance.post('affiliates/application', {
        name: form.name,
        email: form.email,
        website: form.website,
        reason: form.reason,
        instagram_link: form.instagram_link.trim() || null,
        tiktok_link: form.tiktok_link.trim() || null,
        facebook_link: form.facebook_link.trim() || null,
        x_link: form.x_link.trim() || null,
      });
      setApplied(true);
      toastSuccess('Application submitted! We will review and get back to you.');
    } catch {
      toastError('Failed to submit. Please try again.');
    } finally {
      setApplying(false);
    }
  };

  if (!loading && !code) {
    return (
      <div className="page-wrapper page-wrapper--wide animate-fade-in">
        <PageHeader title="Affiliate Program" onBack={() => navigate(-1)} />
        {applied ? (
          <GlassCard bordered padding="lg" className="text-center">
            <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
              <Check size={32} className="text-green-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Application Submitted!</h2>
            <p className="text-white/60 text-sm">We will review your application and get back to you within 2-3 business days.</p>
          </GlassCard>
        ) : (
          <div>
            <h2 className="text-4xl font-bold text-white mb-2">Become an affiliate</h2>
            <p className="text-white/70 text-lg mb-8">Earn commissions by referring new users to Ventally.</p>
            <div className="space-y-5 mb-6">
              <div>
                <label className="block text-base text-white mb-2">Full name *</label>
                <Input
                  leftIcon={<User size={20} />}
                  placeholder="Your name"
                  value={form.name}
                  onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-base text-white mb-2">Email address *</label>
                <Input
                  leftIcon={<Mail size={20} />}
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-base text-white mb-2">Website (optional)</label>
                <Input
                  leftIcon={<Link2 size={20} />}
                  placeholder="https://"
                  value={form.website}
                  onChange={e => setForm(p => ({ ...p, website: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-base text-white mb-2">How would you promote Ventally? *</label>
                <div className="relative">
                  <MessageSquare size={20} className="absolute left-4 top-4 text-white/80" />
                  <textarea
                    className="w-full bg-white/10 border border-white/20 rounded-xl pl-12 pr-4 py-3 text-white text-sm focus:outline-none focus:border-primary resize-none"
                    rows={4}
                    placeholder="Tell us about your audience and why you'd like to join."
                    value={form.reason}
                    onChange={e => setForm(p => ({ ...p, reason: e.target.value }))}
                  />
                </div>
              </div>
              <div className="rounded-xl border border-white/20 bg-white/5">
                <button
                  type="button"
                  onClick={() => setSocialOpen(o => !o)}
                  className="w-full flex items-center gap-3 px-4 py-4 text-left"
                >
                  <Link2 size={20} className="text-white/80" />
                  <span className="flex-1">
                    <span className="block text-white font-semibold">Social profiles</span>
                    <span className="block text-white/55 text-sm">Optional</span>
                  </span>
                  {socialOpen ? <Minus size={20} className="text-white" /> : <Plus size={20} className="text-white" />}
                </button>
                {socialOpen && (
                  <div className="px-4 pb-4 space-y-3">
                    {([
                      ['instagram_link', 'Instagram', 'instagram.com/yourprofile'],
                      ['tiktok_link', 'TikTok', 'tiktok.com/@yourprofile'],
                      ['facebook_link', 'Facebook', 'facebook.com/yourprofile'],
                      ['x_link', 'X', 'x.com/yourprofile'],
                    ] as const).map(([key, name, ph]) => (
                      <div key={key}>
                        <label className="block text-sm text-white/70 mb-1.5">{name}</label>
                        <Input
                          placeholder={ph}
                          value={form[key]}
                          onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <Button variant="primary" fullWidth loading={applying} onClick={handleApply}>
              Submit application
            </Button>
            <p className="text-center text-white/70 text-sm mt-3">Our team will review your application.</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="page-wrapper page-wrapper--wide animate-fade-in">
      <PageHeader
        title="Affiliate Dashboard"
        subtitle="Track your referrals and earnings"
        onBack={() => navigate(-1)}
      />

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        {[
          { label: 'Clicks', value: stats?.total_clicks || 0, icon: <TrendingUp size={20} className="text-primary" /> },
          { label: 'Signups', value: stats?.total_conversions || 0, icon: <Users size={20} className="text-primary" /> },
          { label: 'Earned', value: `$${Number(stats?.total_earnings || 0).toFixed(2)}`, icon: <DollarSign size={20} className="text-primary" /> },
        ].map(item => (
          <GlassCard key={item.label} bordered padding="md" className="text-center">
            <div className="flex justify-center mb-2">{item.icon}</div>
            <p className="text-2xl font-bold text-white">{loading ? '—' : item.value}</p>
            <p className="text-xs text-white/50 mt-1">{item.label}</p>
          </GlassCard>
        ))}
      </div>

      {/* Affiliate Link */}
      <GlassCard bordered padding="lg" className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-white/50 mb-3">Your Affiliate Link</p>
        <div className="bg-white/10 rounded-xl px-4 py-3 mb-4 flex items-center gap-2">
          <p className="text-sm text-white/70 flex-1 truncate">{affiliateLink || '—'}</p>
          <button onClick={handleCopy} className="flex-shrink-0">
            {copied ? <Check size={18} className="text-green-400" /> : <Copy size={18} className="text-primary" />}
          </button>
        </div>
        <div className="flex gap-3">
          <Button variant="primary" fullWidth leftIcon={<Copy size={16} />} onClick={handleCopy}>
            Copy Link
          </Button>
          <Button variant="glass-bordered" fullWidth leftIcon={<Share2 size={16} />} onClick={handleShare}>
            Share
          </Button>
        </div>
      </GlassCard>

      {/* Reward Breakdown */}
      <GlassCard bordered padding="lg" className="mb-6">
        <p className="text-sm font-semibold text-white mb-4">Reward Breakdown</p>
        <div className="grid grid-cols-3 gap-3 mb-4">
          {[
            { label: 'Pending', value: stats?.pending_rewards ?? 0, color: 'text-amber-400' },
            { label: 'Approved', value: stats?.approved_rewards ?? 0, color: 'text-blue-400' },
            { label: 'Paid Out', value: stats?.paid_rewards ?? 0, color: 'text-green-400' },
          ].map(item => (
            <div key={item.label} className="bg-white/5 rounded-xl p-3 text-center">
              <p className={`text-xl font-bold ${item.color}`}>{loading ? '—' : item.value}</p>
              <p className="text-xs text-white/40 mt-1">{item.label}</p>
            </div>
          ))}
        </div>
        <div className="bg-green-500/10 border border-green-500/25 rounded-xl px-4 py-3">
          <p className="text-xs text-green-300/80">
            💰 Each approved referral earns you a <strong className="text-green-300">$3 credit</strong> added to your wallet. Paid conversions trigger weekly payouts.
          </p>
        </div>
      </GlassCard>

      {/* Commission Info */}
      <GlassCard bordered padding="lg">
        <p className="text-sm font-semibold text-white mb-4">Commission Details</p>
        <div className="space-y-3">
          <div className="flex justify-between">
            <p className="text-sm text-white/60">Reward per approved referral</p>
            <p className="text-sm font-semibold text-green-400">$3.00 credit</p>
          </div>
          <div className="flex justify-between">
            <p className="text-sm text-white/60">Commission per paid conversion</p>
            <p className="text-sm font-semibold text-white">${Number(stats?.commission_value || 5).toFixed(2)}</p>
          </div>
          <div className="flex justify-between">
            <p className="text-sm text-white/60">Commission type</p>
            <p className="text-sm font-semibold text-white capitalize">{stats?.commission_type?.replace('_', ' ') || 'Per Signup'}</p>
          </div>
          <div className="flex justify-between">
            <p className="text-sm text-white/60">Status</p>
            <p className="text-sm font-semibold text-green-400 capitalize">{stats?.status || 'Active'}</p>
          </div>
        </div>
      </GlassCard>
    </div>
  );
};
