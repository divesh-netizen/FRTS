import React from 'react';


  // SVG Icons
export  const PlayIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path d="M8 5v14l11-7z" fill="currentColor"/>
    </svg>
  );

export  const PauseIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" fill="currentColor"/>
    </svg>
  );

export  const LoadingIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="loading-spin">
      <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round"/>
    </svg>
  );

export  const CalendarIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" stroke="#374151" strokeWidth="2" fill="#FFFFFF"/>
      <line x1="16" y1="2" x2="16" y2="6" stroke="#374151" strokeWidth="2"/>
      <line x1="8" y1="2" x2="8" y2="6" stroke="#374151" strokeWidth="2"/>
      <line x1="3" y1="10" x2="21" y2="10" stroke="#374151" strokeWidth="2"/>
    </svg>
  );

export  const ClockIcon = () => (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <circle cx="10" cy="10" r="8" fill="#374151"/>
      <circle cx="10" cy="10" r="6" fill="#FFFFFF"/>
      <line x1="10" y1="6" x2="10" y2="10" stroke="#374151" strokeWidth="1.5" strokeLinecap="round"/>
      <line x1="10" y1="10" x2="13" y2="13" stroke="#374151" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  );

export  const PeopleIcon = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" stroke="#374151" strokeWidth="2" fill="none"/>
      <circle cx="9" cy="7" r="4" stroke="#374151" strokeWidth="2" fill="none"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" stroke="#374151" strokeWidth="2" fill="none"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75" stroke="#374151" strokeWidth="2" fill="none"/>
    </svg>
  );

export  const SkipIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <polygon points="5,4 15,12 5,20" fill="currentColor"/>
      <line x1="19" y1="5" x2="19" y2="19" stroke="currentColor" strokeWidth="2"/>
    </svg>
  );

export  const LiveIcon = () => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" fill="#DC2626"/>
    </svg>
  );

export  const WarningIcon = () => (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
      <path d="M12 9v4m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" stroke="#F59E0B" strokeWidth="2" fill="none"/>
    </svg>
  );