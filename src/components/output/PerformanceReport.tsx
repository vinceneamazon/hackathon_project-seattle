import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BarChart3, TrendingUp, TrendingDown, AlertTriangle, ChevronDown, ChevronUp, Eye, MousePointer, DollarSign, ShoppingCart } from 'lucide-react';
import clsx from 'clsx';

const METRICS = {
  meta: { label: 'Meta Ads', impressions: '24.8K', ctr: '2.75%', cpc: '$0.42', conversions: 18 },
  tiktok: { label: 'TikTok Ads', impressions: '41.3K', ctr: '2.91%', cpc: '$0.28', conversions: 22 },
  website: { label: 'Website', sessions: '1,887', bounce: '64%', addToCart: 52, purchases: 11 },
};

// Use actual images from public/images/
const IMAGE_CURRENT = '/images/25.jpg';
const IMAGE_RECOMMENDED = '/images/26.jpg';

export default function PerformanceReport() {
  const [expanded, setExpanded] = useState(false);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <BarChart3 className="w-5 h-5 text-brand-600" />
        <h3 className="text-sm font-semibold text-surface-700">Campaign Performance Report</h3>
        <span className="text-[10px] bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-medium">3 days</span>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-3 gap-2">
        {Object.entries(METRICS).map(([key, m]) => (
          <div key={key} className="bg-white rounded-xl border border-surface-200 p-3">
            <p className="text-[10px] font-bold text-surface-500 uppercase tracking-wider mb-2">{m.label}</p>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-surface-400 flex items-center gap-1"><Eye className="w-3 h-3" /> {key === 'website' ? 'Sessions' : 'Impressions'}</span>
                <span className="text-xs font-bold text-surface-800">{key === 'website' ? (m as any).sessions : m.impressions}</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[10px] text-surface-400 flex items-center gap-1"><MousePointer className="w-3 h-3" /> {key === 'website' ? 'Bounce' : 'CTR'}</span>
                <span className={clsx('text-xs font-bold', key === 'website' ? 'text-red-600' : 'text-green-600')}>
                  {key === 'website' ? (m as any).bounce : (m as any).ctr}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-surface-400 flex items-center gap-1">
                  {key === 'website' ? <ShoppingCart className="w-3 h-3" /> : <DollarSign className="w-3 h-3" />}
                  {key === 'website' ? 'Purchases' : 'CPC'}
                </span>
                <span className="text-xs font-bold text-surface-800">
                  {key === 'website' ? (m as any).purchases : (m as any).cpc}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom line */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-xs font-semibold text-amber-800">Bottom line</p>
          <p className="text-xs text-amber-700 mt-0.5">People are clicking your ads, but very few are converting after they land. CTR is healthy — the problem is downstream.</p>
        </div>
      </div>

      {/* Expand for full report */}
      <button onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-center gap-2 py-2 rounded-xl border border-brand-200 bg-brand-50 text-brand-700 text-xs font-medium hover:bg-brand-100 transition-colors">
        {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        {expanded ? 'Collapse Report' : 'View Full Analysis & Recommendation'}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="space-y-4 overflow-hidden">

            {/* Who's engaging */}
            <div className="bg-white rounded-xl border border-surface-200 p-4">
              <h4 className="text-xs font-bold text-surface-700 flex items-center gap-1 mb-2"><TrendingUp className="w-3.5 h-3.5 text-green-600" /> Who's Actually Engaging</h4>
              <p className="text-xs text-surface-600 leading-relaxed">Your top-performing segment is <strong>working professionals aged 25–34</strong>, mostly urban commuters and frequent business travelers. They're clicking during morning commute hours (7–9 AM) and evening wind-down (8–10 PM). This is not a sci-fi enthusiast audience — it's busy people looking for a practical, stylish solution.</p>
            </div>

            {/* The mismatch */}
            <div className="bg-red-50 rounded-xl border border-red-200 p-4">
              <h4 className="text-xs font-bold text-red-700 flex items-center gap-1 mb-2"><TrendingDown className="w-3.5 h-3.5" /> The Mismatch I Found</h4>
              <p className="text-xs text-red-700 leading-relaxed">Your current ad creative uses a <strong>sci-fi visual style</strong> — dark tones, futuristic graphics, tech-heavy imagery. But the people who are actually clicking are <strong>commuters and business travelers</strong>. The sci-fi styling is creating friction on your landing page — visitors arrive expecting something sleek and practical, but the page feels like a different brand.</p>
            </div>

            {/* Recommended visuals */}
            <div>
              <h4 className="text-xs font-bold text-green-700 mb-2">Recommended New Creative Direction</h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-green-200 overflow-hidden">
                  <img src="/images/25.jpg" alt="Recommended style 1" className="w-full h-48 object-cover" />
                  <div className="bg-green-50 px-3 py-2">
                    <p className="text-[10px] font-bold text-green-600 uppercase">Urban Commuter</p>
                    <p className="text-[10px] text-green-500">Lifestyle / street style</p>
                  </div>
                </div>
                <div className="rounded-xl border border-green-200 overflow-hidden">
                  <img src="/images/26.jpg" alt="Recommended style 2" className="w-full h-48 object-cover" />
                  <div className="bg-green-50 px-3 py-2">
                    <p className="text-[10px] font-bold text-green-600 uppercase">Business Traveler</p>
                    <p className="text-[10px] text-green-500">Airport / professional</p>
                  </div>
                </div>
              </div>
            </div>

            {/* What's working for similar products */}
            <div className="bg-white rounded-xl border border-surface-200 p-4">
              <h4 className="text-xs font-bold text-surface-700 mb-2">What's Working for Similar Products</h4>
              <p className="text-xs text-surface-600 leading-relaxed">Brands targeting commuter/travel audiences are seeing <strong>2–3× higher conversion</strong> with lifestyle imagery — real people in airports, coffee shops, on trains. Clean, minimal, warm tones. The message that converts is <strong>"fits your life"</strong> not "from the future."</p>
            </div>

            {/* Behavior signal */}
            <div className="bg-blue-50 rounded-xl border border-blue-200 p-4">
              <h4 className="text-xs font-bold text-blue-700 mb-2">Behavior Signal</h4>
              <p className="text-xs text-blue-700 leading-relaxed"><strong>44%</strong> of visitors check the pricing tab (high intent), but only <strong>31%</strong> scroll past the hero. They're interested in the product but bouncing off the visual first impression.</p>
            </div>

            {/* Recommendation */}
            <div className="bg-brand-50 rounded-xl border border-brand-200 p-4">
              <h4 className="text-xs font-bold text-brand-700 mb-2">My Recommendation</h4>
              <p className="text-xs text-brand-700 leading-relaxed">Your audience found you <strong>despite</strong> the creative, not because of it. The data is clear — your buyers are commuters and business travelers, but your brand is speaking sci-fi. Realigning your visual identity to match who's actually buying will have the biggest impact right now.</p>
              <p className="text-xs text-brand-600 mt-2">I've prepared an updated campaign direction — new color palette, lifestyle-focused imagery, and copy that speaks to everyday convenience instead of futuristic tech.</p>
            </div>

          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
