import React, { useState, useEffect } from 'react';
import { storageService } from './services/storageService';
import { ROLES, VOLUNTEER_STATUS } from './constants/roles';
import { DONATION_STATUS } from './constants/donationStatus';
import { getDonationVolunteerProximity, resolveLocationCoords, haversineDistanceKm } from './utils/geoUtils';

// Layout Components
import { AppHeader } from './components/layout/AppHeader';
import { DonorFooterNav } from './components/layout/DonorFooterNav';
import { NotificationDrawer } from './features/notifications/NotificationDrawer';

// Donor Components
import { DonorDashboard } from './features/donor/DonorDashboard';
import { ReportFoodPage } from './features/donor/ReportFoodPage';
import { DonorHistoryPage } from './features/donor/DonorHistoryPage';
import { DonationDetailPage } from './features/donor/DonationDetailPage';

// Volunteer Components
import { VolunteerDashboard } from './features/volunteer/VolunteerDashboard';
import { VolunteerRegistrationPage } from './features/volunteer/VolunteerRegistrationPage';
import { VolunteerPendingPage } from './features/volunteer/VolunteerPendingPage';
import { VolunteerOffersPage } from './features/volunteer/VolunteerOffersPage';
import { ActiveRescuePage } from './features/volunteer/ActiveRescuePage';
import { VolunteerHistoryPage } from './features/volunteer/VolunteerHistoryPage';

// Admin Components
import { AdminDashboard } from './features/admin/AdminDashboard';
import { AdminLoginPage } from './features/admin/AdminLoginPage';

// Profile & Modals
import { ProfilePage } from './features/profile/ProfilePage';
import { AchievementsModal } from './features/profile/AchievementsModal';
import { VolunteerLoginModal } from './features/profile/VolunteerLoginModal';
import { DonorLoginModal } from './features/profile/DonorLoginModal';
import { HeroSplashIntro } from './components/onboarding/HeroSplashIntro';
import { RoleWelcomeModal } from './components/onboarding/RoleWelcomeModal';

// Import CSS
import './styles/tokens.css';
import './styles/global.css';
import './styles/components.css';

// Helper to check if current URL points to the admin route
const checkIsAdminRoute = () => {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const search = window.location.search.toLowerCase();
  return (
    path.startsWith('/admin') ||
    hash.startsWith('#admin') ||
    hash.startsWith('#/admin') ||
    search.includes('admin')
  );
};

const FIRST_VISIT_POPUP_KEY = 'annasetu_first_visit_popup_v2_seen';

export default function App() {
  // Initialize storage and ensure unauthenticated visitors start on the Home Page
  useEffect(() => {
    storageService.init();
    const donorSignedIn = Boolean(storageService.getDonorUser()?.name && storageService.getDonorUser()?.isLoggedIn !== false);
    if (!donorSignedIn && !storageService.isVolunteerLoggedIn()) {
      storageService.setActiveRole(ROLES.DONOR);
    }
  }, []);

  // Separate Routing State: Admin is strictly accessible via /admin or #/admin
  const [isAdminRoute, setIsAdminRoute] = useState(checkIsAdminRoute());

  useEffect(() => {
    const handleUrlChange = () => {
      setIsAdminRoute(checkIsAdminRoute());
    };
    window.addEventListener('popstate', handleUrlChange);
    window.addEventListener('hashchange', handleUrlChange);
    return () => {
      window.removeEventListener('popstate', handleUrlChange);
      window.removeEventListener('hashchange', handleUrlChange);
    };
  }, []);

  const navigateToAdmin = () => {
    window.history.pushState({}, '', '/admin');
    setIsAdminRoute(true);
  };

  const navigateToApp = () => {
    window.history.pushState({}, '', '/');
    setIsAdminRoute(false);
  };

  // Reactive State
  const [activeRole, setActiveRole] = useState(() => {
    const donorSignedIn = Boolean(storageService.getDonorUser()?.name && storageService.getDonorUser()?.isLoggedIn !== false);
    if (!donorSignedIn && !storageService.isVolunteerLoggedIn()) {
      return ROLES.DONOR;
    }
    return storageService.getActiveRole();
  });
  const [activeVolunteerId, setActiveVolunteerId] = useState(storageService.getActiveVolunteerId());
  const [isVolunteerLoggedIn, setIsVolunteerLoggedIn] = useState(storageService.isVolunteerLoggedIn());
  const [donations, setDonations] = useState(storageService.getDonations());
  const [destinations, setDestinations] = useState(storageService.getDestinations());
  const [volunteers, setVolunteers] = useState(storageService.getVolunteers());
  const [notifications, setNotifications] = useState(storageService.getNotifications());

  // Navigation State
  const [donorTab, setDonorTab] = useState('home'); // home | report | history | profile
  const [volunteerTab, setVolunteerTab] = useState('home'); // home | requests | active | profile | register | history
  const [selectedDonation, setSelectedDonation] = useState(null);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  // Global Interactive & Onboarding Modals
  const [showHeroSplash, setShowHeroSplash] = useState(!checkIsAdminRoute());
  const [showRolePopup, setShowRolePopup] = useState(false);
  const [isAchievementsOpen, setIsAchievementsOpen] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [donorUser, setDonorUser] = useState(storageService.getDonorUser());
  const [adminUser, setAdminUser] = useState(storageService.getAdminUser());
  const [isDonorLoginOpen, setIsDonorLoginOpen] = useState(false);
  const [donorLoginMessage, setDonorLoginMessage] = useState('');
  const [donorLoginDefaultTab, setDonorLoginDefaultTab] = useState('login');
  const [profilePromptMessage, setProfilePromptMessage] = useState('');
  const [pendingDonateAfterLogin, setPendingDonateAfterLogin] = useState(false);

  const handleHeroSplashComplete = () => {
    setShowHeroSplash(false);
    const hasSignedInDonor = Boolean(storageService.getDonorUser()?.name && storageService.getDonorUser()?.isLoggedIn !== false);
    const hasSignedInVolunteer = storageService.isVolunteerLoggedIn();
    if (!hasSignedInDonor && !hasSignedInVolunteer) {
      // Ensure actual Home Page is opened directly behind the popup
      storageService.setActiveRole(ROLES.DONOR);
      setActiveRole(ROLES.DONOR);
      setDonorTab('home');
      setSelectedDonation(null);

      // Show small optional popup only on first-time visit
      const hasSeenRolePopup = typeof window !== 'undefined' && localStorage.getItem(FIRST_VISIT_POPUP_KEY) === 'true';
      if (!hasSeenRolePopup) {
        setShowRolePopup(true);
      }
    }
  };

  const markFirstVisitPopupSeen = () => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(FIRST_VISIT_POPUP_KEY, 'true');
    }
  };

  const openDonorAuth = (msg = '', defaultTab = 'login', goToDonateAfter = false) => {
    setDonorLoginMessage(msg || '');
    setDonorLoginDefaultTab(defaultTab);
    setPendingDonateAfterLogin(Boolean(goToDonateAfter));
    setIsDonorLoginOpen(true);
  };

  // Synchronize state when custom event fires
  useEffect(() => {
    const handleStateChange = () => {
      setActiveRole(storageService.getActiveRole());
      setActiveVolunteerId(storageService.getActiveVolunteerId());
      setIsVolunteerLoggedIn(storageService.isVolunteerLoggedIn());
      setDonorUser(storageService.getDonorUser());
      setAdminUser(storageService.getAdminUser());
      setDonations(storageService.getDonations());
      setDestinations(storageService.getDestinations());
      setVolunteers(storageService.getVolunteers());
      setNotifications(storageService.getNotifications());
    };

    window.addEventListener('annasetu:stateChange', handleStateChange);
    window.addEventListener('storage', handleStateChange);

    // Auto-poll every 1.5s to ensure cross-tab & multi-device updates appear live without manual refresh
    const pollInterval = setInterval(handleStateChange, 1500);

    return () => {
      window.removeEventListener('annasetu:stateChange', handleStateChange);
      window.removeEventListener('storage', handleStateChange);
      clearInterval(pollInterval);
    };
  }, []);

  // Current active volunteer object
  const currentVolunteer = volunteers.find(v => v.id === activeVolunteerId) || volunteers[0];

  // Active rescue item for volunteer
  const activeRescueItem = donations.find(
    d => (d.assignedVolunteerId === currentVolunteer?.id || d.assignedVolunteerName === currentVolunteer?.name) &&
      (d.status === DONATION_STATUS.ACCEPTED ||
        d.status === DONATION_STATUS.VOLUNTEER_AT_PICKUP ||
        d.status === DONATION_STATUS.PICKED_UP ||
        d.status === DONATION_STATUS.DISTRIBUTION_IN_PROGRESS ||
        d.status === DONATION_STATUS.PROOF_SUBMITTED)
  );

  // Role Switch Handler (Community App: Donor / Volunteer)
  const handleRoleChange = (role, volunteerId = null) => {
    storageService.setActiveRole(role, volunteerId);
    setSelectedDonation(null);
    if (role === ROLES.DONOR) setDonorTab('home');
    if (role === ROLES.VOLUNTEER) setVolunteerTab('home');
  };

  // Permanent Navigation Handlers
  const handleNavigateHome = () => {
    setSelectedDonation(null);
    setProfilePromptMessage('');
    if (communityRole === ROLES.VOLUNTEER && !isVolunteerLoggedIn) {
      storageService.setActiveRole(ROLES.DONOR);
      setActiveRole(ROLES.DONOR);
    }
    setDonorTab('home');
    setVolunteerTab('home');
  };

  const handleNavigateBack = () => {
    if (selectedDonation) {
      setSelectedDonation(null);
      return;
    }
    if (communityRole === ROLES.DONOR && donorTab !== 'home') {
      setDonorTab('home');
      return;
    }
    if (communityRole === ROLES.VOLUNTEER && volunteerTab !== 'home') {
      setVolunteerTab('home');
      return;
    }
    if (communityRole === ROLES.VOLUNTEER && !isVolunteerLoggedIn) {
      storageService.setActiveRole(ROLES.DONOR);
      setActiveRole(ROLES.DONOR);
      setDonorTab('home');
      return;
    }
    if (typeof window !== 'undefined' && window.history.length > 1) {
      window.history.back();
    }
  };

  const handleNavigateProfile = (promptMsg = '') => {
    setSelectedDonation(null);
    setProfilePromptMessage(typeof promptMsg === 'string' ? promptMsg : '');
    if (communityRole === ROLES.DONOR) {
      setDonorTab('profile');
    } else if (!isVolunteerLoggedIn) {
      storageService.setActiveRole(ROLES.DONOR);
      setActiveRole(ROLES.DONOR);
      setDonorTab('profile');
    } else {
      setVolunteerTab('profile');
    }
  };

  const handleSelectRoleDonor = () => {
    markFirstVisitPopupSeen();
    setShowRolePopup(false);
    setSelectedDonation(null);
    setProfilePromptMessage('');
    storageService.setActiveRole(ROLES.DONOR);
    setActiveRole(ROLES.DONOR);
    setDonorTab('home');
    openDonorAuth('Create your Annadata (Food Donor) account, or switch to Sign In if already registered.', 'register', false);
  };

  const handleSelectRoleRescuer = () => {
    markFirstVisitPopupSeen();
    setShowRolePopup(false);
    setSelectedDonation(null);
    setProfilePromptMessage('');
    storageService.setActiveRole(ROLES.VOLUNTEER);
    setActiveRole(ROLES.VOLUNTEER);
    setVolunteerTab('register');
  };

  const handleSelectRoleGuest = () => {
    markFirstVisitPopupSeen();
    setShowRolePopup(false);
    setSelectedDonation(null);
    setProfilePromptMessage('');
    storageService.setActiveRole(ROLES.DONOR);
    setActiveRole(ROLES.DONOR);
    setDonorTab('home');
  };

  const handleNavigateRegister = () => {
    setSelectedDonation(null);
    storageService.setActiveRole(ROLES.VOLUNTEER);
    setActiveRole(ROLES.VOLUNTEER);
    setVolunteerTab('register');
  };

  const handleNavigateHistory = () => {
    setSelectedDonation(null);
    if (communityRole === ROLES.DONOR) {
      setDonorTab('history');
    } else {
      setVolunteerTab('history');
    }
  };

  const handleVolunteerLogout = () => {
    storageService.logoutVolunteer();
    setIsVolunteerLoggedIn(false);
    setVolunteerTab('home');
  };

  const handleVolunteerLoginSuccess = (vol) => {
    setActiveVolunteerId(vol.id);
    setIsVolunteerLoggedIn(true);
    setActiveRole(ROLES.VOLUNTEER);
    storageService.setActiveRole(ROLES.VOLUNTEER, vol.id);
    setVolunteerTab('home'); // Opens Annasevak's personal dashboard
  };

  // Donor Actions
  const handleDonorLoginSuccess = (donor) => {
    setDonorUser(donor);
    setIsDonorLoginOpen(false);
    setActiveRole(ROLES.DONOR);
    storageService.setActiveRole(ROLES.DONOR);
    if (pendingDonateAfterLogin) {
      setPendingDonateAfterLogin(false);
      setDonorTab('report');
    } else {
      setDonorTab('home'); // Opens Annadata's personal dashboard
    }
  };

  const handleDonorLogout = () => {
    storageService.logoutDonor();
    setDonorUser(null);
    setDonorTab('home');
  };

  const handleCreateDonation = async (newDonationData) => {
    const result = await storageService.addDonation(newDonationData);
    setDonations(storageService.getDonations());
    return result;
  };

  // Volunteer Actions
  const handleRegisterVolunteer = (volData) => {
    const registered = storageService.registerVolunteer(volData);
    setActiveVolunteerId(registered.id);
    setIsVolunteerLoggedIn(true);
    setActiveRole(ROLES.VOLUNTEER);
    setVolunteerTab('profile');
  };

  const handleUpdateVolunteerProfile = (updatedFields) => {
    storageService.updateVolunteerProfile(currentVolunteer.id, updatedFields);
  };

  const handleAcceptOffer = (donationId) => {
    const targetDonation = donations.find(d => d.id === donationId);
    let chosenDest = destinations.find(d => d.id === targetDonation?.destinationId);
    if (!chosenDest && destinations.length > 0 && targetDonation) {
      const pickupTuple = resolveLocationCoords(targetDonation.pickupAddress || '', targetDonation.pickupCoordinates, 0);
      const activeDests = destinations.filter(d => d.active !== false);
      const pool = activeDests.length > 0 ? activeDests : destinations;
      chosenDest = pool.reduce((best, cand) => {
        if (!best) return cand;
        const bCoords = resolveLocationCoords(best.address || best.name, best.coordinates, 1);
        const cCoords = resolveLocationCoords(cand.address || cand.name, cand.coordinates, 2);
        const bDist = haversineDistanceKm(pickupTuple[0], pickupTuple[1], bCoords[0], bCoords[1]) ?? 9999;
        const cDist = haversineDistanceKm(pickupTuple[0], pickupTuple[1], cCoords[0], cCoords[1]) ?? 9999;
        return cDist < bDist ? cand : best;
      }, null);
    }

    storageService.updateDonationStatus(
      donationId,
      DONATION_STATUS.ACCEPTED,
      {
        assignedVolunteerId: currentVolunteer?.id,
        assignedVolunteerName: currentVolunteer?.name,
        destinationId: chosenDest?.id || targetDonation?.destinationId,
        destinationName: chosenDest?.name || targetDonation?.destinationName || 'Assigned Community Shelter',
        statusNote: `Volunteer ${currentVolunteer?.name} accepted rescue & locked route${chosenDest?.name ? ` to ${chosenDest.name}` : ''}. Now on the way to pickup!`
      },
      `Volunteer (${currentVolunteer?.name})`
    );
    setVolunteerTab('active');
  };

  const handleDeclineOffer = (donationId, reason) => {
    storageService.updateDonationStatus(
      donationId,
      DONATION_STATUS.APPROVED_FOR_MATCHING,
      {
        assignedVolunteerId: null,
        assignedVolunteerName: null,
        declinedVolunteerId: currentVolunteer?.id,
        statusNote: `Volunteer ${currentVolunteer?.name || 'Sevak'} declined: ${reason}. Returned to matching queue.`
      },
      `Volunteer (${currentVolunteer?.name})`
    );
  };

  const handleUpdateStatus = (donationId, newStatus, extraData = {}) => {
    storageService.updateDonationStatus(
      donationId,
      newStatus,
      extraData,
      isAdminRoute ? 'Admin' : `Volunteer (${currentVolunteer?.name})`
    );
  };

  // Community role: mobile panel cannot be admin
  const communityRole = activeRole === ROLES.ADMIN ? ROLES.DONOR : activeRole;
  const isDonorSignedIn = Boolean(donorUser && donorUser.name && donorUser.isLoggedIn !== false);

  // Scope Donor portal views to the signed-in donor's own donations (Guest sees a clean fresh screen)
  const donorOwnedDonations = isDonorSignedIn
    ? donations.filter((d) => {
      const userDigits = String(donorUser.phone || '').replace(/\D/g, '').slice(-10);
      const donDigits = String(d.donorPhone || '').replace(/\D/g, '').slice(-10);
      if (userDigits && donDigits && userDigits === donDigits) return true;
      return Boolean(
        donorUser.name &&
        d.donorName &&
        d.donorName.trim().toLowerCase() === donorUser.name.trim().toLowerCase()
      );
    })
    : [];

  const visibleNotifications = notifications.filter((n) => {
    if (n.forRole && n.forRole !== communityRole) return false;
    if (communityRole === ROLES.DONOR) {
      if (!isDonorSignedIn) return false;
      if (n.donationId) {
        return donorOwnedDonations.some((d) => d.id === n.donationId);
      }
    }
    if (communityRole === ROLES.VOLUNTEER) {
      if (!isVolunteerLoggedIn) return false;
      if (n.recipientId && currentVolunteer?.id && n.recipientId !== currentVolunteer.id) return false;
    }
    return true;
  });

  // 1. ADMIN SURFACE: Dedicated Route (/admin or #/admin)
  // Full desktop layout with no mobile simulator constraints, gated behind Admin JWT authentication
  if (isAdminRoute) {
    if (!adminUser) {
      return (
        <div className="annasetu-app admin-portal-page">
          <AdminLoginPage
            onLoginSuccess={(admin) => setAdminUser(admin)}
            onNavigateApp={navigateToApp}
          />
        </div>
      );
    }

    return (
      <div className="annasetu-app admin-portal-page">
        <main className="admin-main-viewport">
          <AdminDashboard
            donations={donations}
            destinations={destinations}
            volunteers={volunteers}
            onUpdateDonationStatus={handleUpdateStatus}
            onUpdateVolunteerStatus={(volId, status, notes) => {
              storageService.updateVolunteerStatus(volId, status, notes);
            }}
            onAddDestination={(dest) => {
              storageService.addDestination(dest);
            }}
            onNavigateApp={navigateToApp}
            onLogoutAdmin={() => {
              storageService.logoutAdmin();
              setAdminUser(null);
            }}
          />
        </main>
      </div>
    );
  }

  // 2. COMMUNITY MOBILE APP SURFACE: Route (/)
  // Laptop/Tablet: Centered in realistic smartphone bezel outline on pure white background
  // Mobile (< 768px): Native full screen with zero borders and edge-to-edge light creamy layout
  // Bottom navigation is completely removed as requested
  return (
    <div className="mobile-experience-wrapper">
      <div className="phone-mockup-frame">
        {/* Hardware Notch / Dynamic Island (only visible on tablet & laptop) */}
        <div className="phone-notch">
          <div className="phone-speaker" />
          <div className="phone-camera" />
        </div>

        {/* Inner Phone Screen */}
        <div className="phone-screen">
          <main className="app-main-content">
            {/* Top Header: Unique Logo + Name, Permanent Home & Profile Buttons */}
            <AppHeader
              activeRole={communityRole}
              activeVolunteer={currentVolunteer}
              isLoggedIn={isVolunteerLoggedIn}
              donorUser={donorUser}
              onNavigateHome={handleNavigateHome}
              onNavigateProfile={handleNavigateProfile}
              onNavigateRegister={handleNavigateRegister}
              onNavigateHistory={handleNavigateHistory}
              onOpenAchievements={() => setIsAchievementsOpen(true)}
              onRoleChange={handleRoleChange}
              onLogout={handleVolunteerLogout}
              onOpenLogin={() => setIsLoginOpen(true)}
              onOpenDonorLogin={(msg, defaultTab = 'login') => openDonorAuth(msg, defaultTab)}
              onDonorLogout={handleDonorLogout}
              onBack={handleNavigateBack}
              onOpenNotifications={() => setIsNotificationOpen(true)}
              unreadNotificationsCount={visibleNotifications.filter(n => !n.read).length}
            />

            <div className="app-content-scroll">
              {/* Selected Donation Deep-Dive Timeline */}
              {selectedDonation ? (
                <DonationDetailPage
                  donation={donations.find(d => d.id === selectedDonation.id) || selectedDonation}
                  onBack={() => setSelectedDonation(null)}
                />
              ) : communityRole === ROLES.DONOR ? (
                /* DONOR VIEWS */
                <>
                  {donorTab === 'home' && (
                    <DonorDashboard
                      donations={donorOwnedDonations}
                      donorUser={donorUser}
                      isVolunteerLoggedIn={isVolunteerLoggedIn}
                      onOpenDonorLogin={(msg, defaultTab = 'login', goToDonateAfter = false) =>
                        openDonorAuth(msg, defaultTab, goToDonateAfter)
                      }
                      onOpenProfile={() => handleNavigateProfile()}
                      onNavigateReport={() => setDonorTab('report')}
                      onSelectDonation={(d) => setSelectedDonation(d)}
                    />
                  )}
                  {donorTab === 'report' && (
                    <ReportFoodPage
                      onBack={() => setDonorTab('home')}
                      onSubmitSuccess={handleCreateDonation}
                      onRequireAuth={() => openDonorAuth('Sign in as Food Donor (Annadata) so your surplus food request publishes live to Admin & volunteers.', 'login', true)}
                      onTrackDonation={(created) => setSelectedDonation(created)}
                      onNavigateHistory={() => setDonorTab('history')}
                    />
                  )}
                  {donorTab === 'history' && (
                    <DonorHistoryPage
                      donations={donorOwnedDonations}
                      onSelectDonation={(d) => setSelectedDonation(d)}
                    />
                  )}
                  {donorTab === 'profile' && (
                    <ProfilePage
                      role={communityRole}
                      volunteer={currentVolunteer}
                      isLoggedIn={isVolunteerLoggedIn}
                      donorUser={donorUser}
                      profilePromptMessage={profilePromptMessage}
                      onResetDemo={() => storageService.resetDemoData()}
                      onSwitchRole={handleRoleChange}
                      onNavigateHistory={() => setDonorTab('history')}
                      onOpenDonorLogin={(msg, defaultTab = 'login') => openDonorAuth(msg, defaultTab)}
                      onNavigateLogin={() => setIsLoginOpen(true)}
                      onNavigateRegister={handleNavigateRegister}
                      onDonorLogout={handleDonorLogout}
                      onUpdateDonorProfile={(updated) => {
                        setDonorUser(updated);
                      }}
                    />
                  )}
                </>
              ) : (
                /* VOLUNTEER VIEWS */
                volunteerTab === 'register' ? (
                  <VolunteerRegistrationPage
                    onSubmitRegistration={handleRegisterVolunteer}
                    onNavigateLogin={() => setIsLoginOpen(true)}
                    onBack={() => setVolunteerTab('home')}
                  />
                ) : !isVolunteerLoggedIn ? (
                  <ProfilePage
                    role={ROLES.VOLUNTEER}
                    volunteer={currentVolunteer}
                    donorUser={donorUser}
                    isLoggedIn={false}
                    onSwitchRole={handleRoleChange}
                    onOpenDonorLogin={(msg, defaultTab = 'login') => openDonorAuth(msg, defaultTab)}
                    onNavigateLogin={() => setIsLoginOpen(true)}
                    onNavigateRegister={handleNavigateRegister}
                  />
                ) : volunteerTab === 'history' ? (
                  <VolunteerHistoryPage
                    volunteer={currentVolunteer}
                    donations={donations}
                    onSelectDonation={(d) => setSelectedDonation(d)}
                    onBack={() => setVolunteerTab('home')}
                  />
                ) : currentVolunteer?.status === VOLUNTEER_STATUS.PENDING ? (
                  /* Pending Verification State Screen */
                  <VolunteerPendingPage
                    volunteer={currentVolunteer}
                    onSimulateAdminApproval={() => {
                      storageService.updateVolunteerStatus(
                        currentVolunteer.id,
                        VOLUNTEER_STATUS.VERIFIED_ACTIVE,
                        'Verified via instant test simulation'
                      );
                    }}
                    onSwitchToVerified={() => {
                      storageService.setActiveRole(ROLES.VOLUNTEER, 'vol-01');
                    }}
                  />
                ) : (
                  /* Verified Volunteer Views */
                  <>
                    {volunteerTab === 'home' && (
                      <VolunteerDashboard
                        volunteer={currentVolunteer}
                        donations={donations}
                        destinations={destinations}
                        onToggleAvailability={() => {
                          storageService.toggleVolunteerAvailability(currentVolunteer.id);
                        }}
                        onNavigateOffers={() => setVolunteerTab('requests')}
                        onNavigateActiveRescue={() => setVolunteerTab('active')}
                        onSelectDonation={(d) => setSelectedDonation(d)}
                        onAcceptOffer={handleAcceptOffer}
                        onDeclineOffer={handleDeclineOffer}
                        onOpenEditProfile={() => setVolunteerTab('profile')}
                      />
                    )}
                    {volunteerTab === 'requests' && (
                      <VolunteerOffersPage
                        volunteer={currentVolunteer}
                        offers={donations.filter(d => {
                          if (
                            d.status === DONATION_STATUS.ASSIGNED_AWAITING_ACCEPTANCE &&
                            (d.assignedVolunteerId === currentVolunteer?.id || d.assignedVolunteerName === currentVolunteer?.name)
                          ) {
                            return true;
                          }
                          if (
                            !d.assignedVolunteerId &&
                            currentVolunteer?.status === VOLUNTEER_STATUS.VERIFIED_ACTIVE &&
                            currentVolunteer?.isAvailable !== false &&
                            (d.status === DONATION_STATUS.SUBMITTED ||
                              d.status === DONATION_STATUS.UNDER_REVIEW ||
                              d.status === DONATION_STATUS.APPROVED_FOR_MATCHING)
                          ) {
                            return getDonationVolunteerProximity(d, currentVolunteer, storageService.getLiveVolunteerLocations()).isNear;
                          }
                          return false;
                        })}
                        onAcceptOffer={handleAcceptOffer}
                        onDeclineOffer={handleDeclineOffer}
                        onBack={() => setVolunteerTab('home')}
                      />
                    )}
                    {volunteerTab === 'active' && (
                      <ActiveRescuePage
                        rescue={activeRescueItem}
                        destinations={destinations}
                        onUpdateStatus={handleUpdateStatus}
                        onBack={() => setVolunteerTab('home')}
                      />
                    )}
                    {volunteerTab === 'profile' && (
                      <ProfilePage
                        role={communityRole}
                        volunteer={currentVolunteer}
                        isLoggedIn={isVolunteerLoggedIn}
                        onToggleAvailability={() => {
                          storageService.toggleVolunteerAvailability(currentVolunteer.id);
                        }}
                        onResetDemo={() => storageService.resetDemoData()}
                        onSwitchRole={handleRoleChange}
                        onUpdateProfile={handleUpdateVolunteerProfile}
                        onLogout={handleVolunteerLogout}
                        onNavigateLogin={() => setIsLoginOpen(true)}
                        onNavigateRegister={handleNavigateRegister}
                        onNavigateHistory={handleNavigateHistory}
                      />
                    )}
                  </>
                )
              )}
            </div>

            {/* Donor Bottom Footer Navigation Bar — Distinct Color Shade */}
            {communityRole === ROLES.DONOR && (
              <DonorFooterNav
                currentTab={donorTab}
                isTracking={selectedDonation !== null}
                hasActiveDonation={Boolean(
                  donorOwnedDonations.find(
                    d => d.status !== DONATION_STATUS.COMPLETED &&
                      d.status !== DONATION_STATUS.CANCELLED &&
                      d.status !== DONATION_STATUS.EXPIRED
                  )
                )}
                onNavigateHome={() => {
                  setSelectedDonation(null);
                  setDonorTab('home');
                }}
                onNavigateYourDonations={() => {
                  setSelectedDonation(null);
                  setDonorTab('history');
                }}
                onNavigateTrack={() => {
                  const active = donorOwnedDonations.find(
                    d => d.status !== DONATION_STATUS.COMPLETED &&
                      d.status !== DONATION_STATUS.CANCELLED &&
                      d.status !== DONATION_STATUS.EXPIRED
                  );
                  if (active) {
                    setSelectedDonation(active);
                  } else if (donorOwnedDonations.length > 0) {
                    setSelectedDonation(donorOwnedDonations[0]);
                  } else {
                    setDonorTab('history');
                  }
                }}
              />
            )}
          </main>

          {/* Global In-App Notifications Drawer */}
          <NotificationDrawer
            isOpen={isNotificationOpen}
            onClose={() => setIsNotificationOpen(false)}
            notifications={visibleNotifications}
            onMarkRead={(id) => storageService.markNotificationRead(id)}
            onMarkAllRead={() => storageService.markAllNotificationsRead(communityRole)}
            onSelectDonation={(donationId) => {
              const found = donations.find(d => d.id === donationId);
              if (found) setSelectedDonation(found);
            }}
          />

          {/* Interactive Achievements & Rewards Modal */}
          <AchievementsModal
            isOpen={isAchievementsOpen}
            onClose={() => setIsAchievementsOpen(false)}
            volunteer={currentVolunteer}
          />

          {/* Interactive Volunteer Login Modal */}
          <VolunteerLoginModal
            isOpen={isLoginOpen}
            onClose={() => setIsLoginOpen(false)}
            onLoginSuccess={handleVolunteerLoginSuccess}
            onNavigateRegister={handleNavigateRegister}
          />

          {/* Interactive Food Donor Login / Registration Modal */}
          <DonorLoginModal
            isOpen={isDonorLoginOpen}
            onClose={() => {
              setIsDonorLoginOpen(false);
              setPendingDonateAfterLogin(false);
              storageService.setDonorPopupSeen(true);
            }}
            onLoginSuccess={handleDonorLoginSuccess}
            initialMessage={donorLoginMessage}
            defaultTab={donorLoginDefaultTab}
          />

          {/* 1. Initial 2-3s Animated Thematic Hero Splash Intro */}
          {showHeroSplash && (
            <HeroSplashIntro
              durationMs={2700}
              onComplete={handleHeroSplashComplete}
            />
          )}

          {/* 2. Optional Role Selection Popup After Splash (Cross (X) = Browse as Guest) */}
          <RoleWelcomeModal
            isOpen={showRolePopup}
            onCloseGuest={handleSelectRoleGuest}
            onSelectDonor={handleSelectRoleDonor}
            onSelectRescuer={handleSelectRoleRescuer}
            onSelectGuest={handleSelectRoleGuest}
          />
        </div>

        {/* Home Indicator Bar */}
        <div className="phone-home-indicator" />
      </div>

      {/* Desktop Helper Link for Admin (/admin) */}
      <div className="desktop-admin-hint">
        <span>AnnaSetu Mobile Community Platform</span>
        <span style={{ margin: '0 8px', opacity: 0.5 }}>•</span>
        <a
          href="/admin"
          onClick={(e) => {
            e.preventDefault();
            navigateToAdmin();
          }}
          className="desktop-admin-link"
        >
          Open Admin Portal (/admin) ↗
        </a>
      </div>
    </div>
  );
}
