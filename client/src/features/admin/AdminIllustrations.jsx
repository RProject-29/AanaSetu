import React from 'react';

export const AdminSidebarLogo = () => (
  <div className="admin-sidebar-brand">
    <div className="admin-sidebar-logo-emblem" aria-hidden="true">
      <svg width="46" height="46" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="asBowlGrad" x1="12" y1="30" x2="52" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0D7A3E" />
            <stop offset="100%" stopColor="#024D27" />
          </linearGradient>
          <linearGradient id="asLeafGradA" x1="18" y1="8" x2="36" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#52C466" />
            <stop offset="100%" stopColor="#128241" />
          </linearGradient>
          <linearGradient id="asLeafGradB" x1="34" y1="10" x2="52" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6CD47E" />
            <stop offset="100%" stopColor="#1B944B" />
          </linearGradient>
        </defs>
        {/* Left & Center Sprouting Leaves */}
        <path
          d="M32 30C32 30 22 28 18 18C16.5 14.5 18 10 18 10C18 10 26 11 30 18C32 21.5 32 30 32 30Z"
          fill="url(#asLeafGradA)"
        />
        <path
          d="M32 30C32 30 42 27 46 17C47.5 13.5 46 9 46 9C46 9 38 10.5 34 17.5C32 21 32 30 32 30Z"
          fill="url(#asLeafGradB)"
        />
        <path
          d="M32 29C32 29 27 18 32 6C37 18 32 29 32 29Z"
          fill="#22A855"
        />
        {/* Serving Bowl / Bridge */}
        <path
          d="M11 33C11 31.3431 12.3431 30 14 30H50C51.6569 30 53 31.3431 53 33C53 44.598 43.598 54 32 54C20.402 54 11 44.598 11 33Z"
          fill="url(#asBowlGrad)"
        />
        {/* Rim Highlight */}
        <path
          d="M15 33.5H49"
          stroke="#A7F3D0"
          strokeOpacity="0.45"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Base */}
        <rect x="23" y="54" width="18" height="3.5" rx="1.75" fill="#024D27" />
      </svg>
    </div>
    <div className="admin-sidebar-brand-text">
      <span className="admin-sidebar-title">AnnaSetu</span>
      <span className="admin-sidebar-slogan">Food Rescue. Greater Impact.</span>
    </div>
  </div>
);

export const AdminEarthCard = () => (
  <div className="admin-sidebar-earth-card">
    <div className="admin-earth-badge" aria-hidden="true">
      <svg width="26" height="26" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="18" cy="18" r="18" fill="#0B7A3E" />
        <path
          d="M11.5 21.5C10.5 17 13.5 12.5 18 11.5C21.5 10.8 24.5 12.5 25.5 15.5"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M24.5 17.5C25 21.5 22 25 17.8 25.2C14.5 25.4 12.2 23.6 11.5 21.5"
          stroke="#A7F3D0"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path d="M18 15C18 15 21 15 22 18C19 19 17 17.5 18 15Z" fill="#FFFFFF" />
      </svg>
    </div>
    <p className="admin-earth-caption">
      Together
      <br />
      we reduce
      <br />
      food waste
    </p>
    <div className="admin-earth-globe-wrap" aria-hidden="true">
      <svg viewBox="0 0 180 128" fill="none" xmlns="http://www.w3.org/2000/svg" className="admin-earth-globe-svg">
        <defs>
          <radialGradient id="earthOcean" cx="50%" cy="40%" r="60%">
            <stop offset="0%" stopColor="#E6F8EC" />
            <stop offset="65%" stopColor="#B8E6C6" />
            <stop offset="100%" stopColor="#77C992" />
          </radialGradient>
          <linearGradient id="earthLand" x1="40" y1="30" x2="140" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4CAF50" />
            <stop offset="100%" stopColor="#1B7A3E" />
          </linearGradient>
          <clipPath id="earthClip">
            <circle cx="90" cy="82" r="56" />
          </clipPath>
        </defs>
        {/* Top sprouting leaves */}
        <path d="M90 27C90 27 78 21 76 10C84 11 91 17 90 27Z" fill="#37A354" />
        <path d="M91 27C91 27 104 20 108 9C99 10 92 16 91 27Z" fill="#5CC56E" />
        {/* Soft halo */}
        <circle cx="90" cy="82" r="62" fill="#D5F1DF" fillOpacity="0.55" />
        {/* Globe */}
        <circle cx="90" cy="82" r="56" fill="url(#earthOcean)" />
        <g clipPath="url(#earthClip)">
          <path
            d="M42 52C52 44 68 46 74 56C79 65 71 73 78 81C84 88 94 86 92 98C90 109 78 122 65 120C52 118 38 98 35 79C33 66 36 57 42 52Z"
            fill="url(#earthLand)"
          />
          <path
            d="M98 42C112 36 132 45 138 62C143 76 131 86 125 94C119 102 128 112 116 118C106 123 95 112 97 100C99 88 108 82 104 71C100 60 88 47 98 42Z"
            fill="url(#earthLand)"
          />
          <ellipse cx="70" cy="54" rx="18" ry="8" fill="#FFFFFF" fillOpacity="0.22" transform="rotate(-20 70 54)" />
        </g>
        <circle cx="90" cy="82" r="56" stroke="#8AD3A2" strokeWidth="1.5" />
      </svg>
    </div>
  </div>
);

export const AdminNatureBanner = () => (
  <div className="admin-nature-banner" aria-hidden="true">
    <svg viewBox="0 0 560 120" fill="none" xmlns="http://www.w3.org/2000/svg" className="admin-nature-svg">
      <defs>
        <linearGradient id="bannerHill" x1="0" y1="30" x2="560" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D7F0DF" stopOpacity="0.2" />
          <stop offset="55%" stopColor="#BCE6C9" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#7DC993" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id="crateFront" x1="150" y1="42" x2="255" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D99B5E" />
          <stop offset="100%" stopColor="#B87439" />
        </linearGradient>
      </defs>

      {/* Soft rolling botanical hills */}
      <path d="M20 120C125 84 250 92 365 62C445 40 510 38 560 48V120H20Z" fill="url(#bannerHill)" />
      <path d="M185 120C275 96 365 96 445 76C495 64 528 66 560 74V120H185Z" fill="#5CB874" fillOpacity="0.28" />

      {/* Floating leaves */}
      <path d="M72 34C72 34 55 27 52 9C69 12 76 24 72 34Z" fill="#57B866" />
      <path d="M52 9C60 19 67 27 72 34" stroke="#2D7A3E" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M98 62C98 62 82 58 79 41C95 43 102 52 98 62Z" fill="#7AD184" />
      <path d="M118 22C118 22 125 12 139 14C134 24 125 26 118 22Z" fill="#7ED489" />
      <path d="M286 28C286 28 298 19 308 7C311 21 300 29 286 28Z" fill="#63C070" />

      {/* Crate back & produce */}
      <rect x="155" y="34" width="96" height="48" rx="4" fill="#9E5E2A" />
      {/* Leafy greens & vegetables */}
      <circle cx="176" cy="32" r="12" fill="#2E9D4E" />
      <circle cx="192" cy="25" r="14" fill="#46B864" />
      <circle cx="211" cy="27" r="13" fill="#248A41" />
      <circle cx="229" cy="32" r="11" fill="#62C775" />
      {/* Tomatoes & Bell Peppers */}
      <circle cx="180" cy="38" r="8.5" fill="#E53E3E" />
      <circle cx="177" cy="35" r="2.5" fill="#FEB2B2" fillOpacity="0.6" />
      <ellipse cx="201" cy="37" rx="9.5" ry="7.5" fill="#F59E0B" />
      <ellipse cx="221" cy="36" rx="8.5" ry="9.5" fill="#7C3AED" />
      <circle cx="236" cy="39" r="7" fill="#EF4444" />
      {/* Carrots */}
      <path d="M186 27L196 13L201 18L191 31Z" fill="#F97316" />
      <path d="M210 25L222 11L227 15L215 29Z" fill="#FB923C" />

      {/* Wooden crate slats */}
      <rect x="151" y="42" width="104" height="12" rx="2" fill="url(#crateFront)" stroke="#8F5422" strokeWidth="1" />
      <rect x="151" y="57" width="104" height="12" rx="2" fill="url(#crateFront)" stroke="#8F5422" strokeWidth="1" />
      <rect x="151" y="72" width="104" height="12" rx="2" fill="url(#crateFront)" stroke="#8F5422" strokeWidth="1" />
      <rect x="156" y="42" width="9" height="42" rx="1.5" fill="#A66530" />
      <rect x="241" y="42" width="9" height="42" rx="1.5" fill="#A66530" />

      {/* Supporting hand */}
      <path
        d="M236 85C245 82 257 79 264 84C269 88 266 98 257 103L231 118L217 106L236 85Z"
        fill="#F4B692"
      />

      {/* Foreground foliage cluster bottom-right */}
      <path d="M394 118C400 98 418 88 438 92C430 109 414 118 394 118Z" fill="#3B9E52" />
      <path d="M434 118C438 92 460 76 482 80C475 100 458 116 434 118Z" fill="#237D3B" />
      <path d="M472 118C480 96 502 86 526 90C516 107 498 118 472 118Z" fill="#52BA67" />
      <path d="M506 118C516 100 538 92 558 96V118H506Z" fill="#1B6A31" />
    </svg>

    <div className="admin-nature-slogan">
      <span>Rescue Food...</span>
      <span>Feed People...</span>
    </div>
  </div>
);
