import React, { useEffect, useState } from 'react';
import { Sparkles, HeartHandshake, Bike, Utensils } from 'lucide-react';
import heroBgServe from '../../assets/hero-bg-serve.jpg';
import heroBgRider from '../../assets/hero-bg-rider.jpg';
import annasetu3DLogo from '../../assets/annasetu-3d-logo.jpg';

export const HeroSplashIntro = ({ durationMs = 2900, onComplete }) => {
  const [isLeaving, setIsLeaving] = useState(false);

  useEffect(() => {
    const fadeLeadMs = 420;
    const stayMs = Math.max(1500, durationMs - fadeLeadMs);

    const fadeTimer = setTimeout(() => {
      setIsLeaving(true);
    }, stayMs);

    const doneTimer = setTimeout(() => {
      if (onComplete) onComplete();
    }, stayMs + fadeLeadMs);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [durationMs, onComplete]);

  const handleSkip = () => {
    if (isLeaving) return;
    setIsLeaving(true);
    setTimeout(() => {
      if (onComplete) onComplete();
    }, 320);
  };

  return (
    <div
      className={`annasetu-hero-splash annasetu-hero-split-bg ${isLeaving ? 'is-leaving' : ''}`}
      onClick={handleSkip}
      role="region"
      aria-label="Welcome to AnnaSetu"
    >
      {/* Split Contrasted Background Layer ONLY — Top Half (Serving Food) + Bottom Half (Delivery Rider) */}
      <div className="splash-bg-stage" aria-hidden="true">
        {/* First Half: Community Food Serving */}
        <div className="splash-bg-half splash-bg-top">
          <img
            src={heroBgServe}
            alt=""
            className="splash-bg-img splash-bg-img-top"
          />
          <div className="splash-bg-tint splash-bg-tint-top" />
        </div>

        {/* Second Half: Rapid Courier Delivery */}
        <div className="splash-bg-half splash-bg-bottom">
          <img
            src={heroBgRider}
            alt=""
            className="splash-bg-img splash-bg-img-bottom"
          />
          <div className="splash-bg-tint splash-bg-tint-bottom" />
        </div>

        {/* Glowing Saffron-Emerald Center Seam Bridging Both Halves */}
        <div className="splash-split-seam" />

        {/* Master Contrast & Readability Scrim */}
        <div className="splash-bg-master-scrim" />
      </div>

      {/* Subtle Ambient Concentric Ripples Behind 3D Logo */}
      <div className="splash-ambient-ring splash-ring-1" aria-hidden="true" />
      <div className="splash-ambient-ring splash-ring-2" aria-hidden="true" />
      <div className="splash-ambient-glow" aria-hidden="true" />

      {/* Centerpiece Dynamic Thematic Motion + 3D Logo */}
      <div className="splash-centerpiece">
        {/* Floating Kinetic Pills */}
        <div className="splash-orbit-pills" aria-hidden="true">
          <div className="splash-float-pill splash-pill-left">
            <Utensils size={12} />
            <span>Share Surplus</span>
          </div>
          <div className="splash-float-pill splash-pill-top">
            <Sparkles size={12} />
            <span>Zero Waste</span>
          </div>
          <div className="splash-float-pill splash-pill-right">
            <Bike size={12} />
            <span>Live Rescue</span>
          </div>
        </div>

        {/* Dynamic Glowing 3D Logo Emblem Showcase */}
        <div className="splash-3d-logo-stage">
          <div className="splash-3d-logo-halo" aria-hidden="true" />
          <div className="splash-3d-logo-frame">
            <img
              src={annasetu3DLogo}
              alt="AnnaSetu 3D Logo"
              className="splash-3d-logo-img"
            />
            <div className="splash-3d-logo-sheen" aria-hidden="true" />
          </div>
        </div>

        {/* Luminous Brand Wordmark & Kinetic Tagline */}
        <div className="splash-brand-copy">
          <div className="splash-hindi-tag">अन्नसेतु • THE FOOD BRIDGE</div>
          <h1 className="splash-wordmark splash-wordmark-on-photo">
            Anna<span>Setu</span>
          </h1>
          <p className="splash-subtitle splash-subtitle-on-photo">
            Connecting Surplus Kitchens to Hungry Plates Across Maharashtra
          </p>
        </div>

        {/* Dynamic Live Rescue Mini Flow Strip */}
        <div className="splash-flow-strip splash-flow-strip-glass" aria-hidden="true">
          <span className="splash-flow-step">
            <HeartHandshake size={12} style={{ color: '#FBBF24' }} /> Annadata
          </span>
          <span className="splash-flow-dots" />
          <span className="splash-flow-step">
            <Bike size={12} style={{ color: '#34D399' }} /> Annasevak
          </span>
          <span className="splash-flow-dots" />
          <span className="splash-flow-step">
            🍲 Warm Meals
          </span>
        </div>
      </div>

      {/* Bottom Timed Progress Track */}
      <div className="splash-footer">
        <div className="splash-progress-track splash-progress-track-glass">
          <div
            className="splash-progress-fill"
            style={{ animationDuration: `${durationMs - 200}ms` }}
          />
        </div>
        <span className="splash-skip-hint splash-skip-hint-light">Tap anywhere to continue</span>
      </div>
    </div>
  );
};
