import { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Menu,
  Search,
  User,
  ChevronDown,
  UtensilsCrossed,
  LogOut,
  Settings,
  FileText,
  Package,
  Users,
  AlertCircle,
  ArrowRight,
  Building2,
  Utensils,
  Grid,
  PlusCircle,
  Bell,
  BellOff,
  Loader2,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@food/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@food/components/ui/dropdown-menu";
import { Input } from "@food/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@food/components/ui/popover";
import { adminAPI } from "@food/api";
import { clearModuleAuth } from "@food/utils/auth";
import { getCachedSettings, loadBusinessSettings, setCachedSettings } from "@food/utils/businessSettings";
import useAdminNotifications from "@food/hooks/useAdminNotifications";
import { isFranchiseSession } from "@food/utils/adminSidebarMenu";
const debugLog = (...args) => { }
const debugWarn = (...args) => { }
const debugError = (...args) => { }


export default function AdminNavbar({ onMenuClick }) {
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [recentSearches, setRecentSearches] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [adminData, setAdminData] = useState(null);
  const [businessSettings, setBusinessSettings] = useState(() => getCachedSettings() || null);
  const [isUpdatingMaintenance, setIsUpdatingMaintenance] = useState(false);
  const searchInputRef = useRef(null);
  const { items: adminNotifications } = useAdminNotifications();

  // Load business settings
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const cached = getCachedSettings();
        if (cached) {
          setBusinessSettings(cached);
        }
        try {
          const res = await adminAPI.getBusinessSettings();
          const fresh = res?.data?.data || res?.data;
          if (fresh) {
            setCachedSettings(fresh);
            setBusinessSettings(fresh);
            return;
          }
        } catch (_) {}
        if (!cached) {
          const settings = await loadBusinessSettings();
          if (settings) {
            setBusinessSettings(settings);
          }
        }
      } catch (error) {
        debugError('Error loading settings:', error);
      }
    };
    loadSettings();

    // Listen for business settings updates
    const handleSettingsUpdate = () => {
      const settings = getCachedSettings();
      if (settings) {
        setBusinessSettings(settings);
      }
    };
    window.addEventListener('businessSettingsUpdated', handleSettingsUpdate);
    return () => window.removeEventListener('businessSettingsUpdated', handleSettingsUpdate);
  }, []);

  const handleToggleMaintenance = async (e) => {
    e?.stopPropagation();
    if (isUpdatingMaintenance) return;
    const currentMode = Boolean(businessSettings?.maintenanceMode);
    const nextMode = !currentMode;
    setIsUpdatingMaintenance(true);

    try {
      const response = await adminAPI.updateBusinessToggles({
        maintenanceMode: nextMode,
      });
      const updated = response?.data?.data || response?.data;
      if (updated) {
        setCachedSettings(updated);
        setBusinessSettings(updated);
        window.dispatchEvent(new CustomEvent("businessSettingsUpdated"));
      } else {
        const nextSettings = { ...(businessSettings || {}), maintenanceMode: nextMode };
        setCachedSettings(nextSettings);
        setBusinessSettings(nextSettings);
        window.dispatchEvent(new CustomEvent("businessSettingsUpdated"));
      }
      toast.success(
        nextMode
          ? "Maintenance mode enabled (Customer ordering suspended)"
          : "Maintenance mode disabled (Platform is live)"
      );
    } catch (error) {
      debugError("Failed to update maintenance mode:", error);
      toast.error(
        error?.response?.data?.message || "Failed to update maintenance mode"
      );
    } finally {
      setIsUpdatingMaintenance(false);
    }
  };

  // Load recent searches from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('admin_recent_searches');
    if (saved) {
      try {
        setRecentSearches(JSON.parse(saved));
      } catch (e) {
        setRecentSearches([]);
      }
    }
  }, []);

  // Universal Search logic
  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (searchQuery.trim().length > 1) {
        setIsSearching(true);
        try {
          const response = await adminAPI.globalSearch(searchQuery);
          if (response?.data?.success) {
            setSearchResults(response.data.data || []);
          }
        } catch (error) {
          debugError('Error searching:', error);
          setSearchResults([]);
        } finally {
          setIsSearching(false);
        }
      } else {
        setSearchResults([]);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  const groupedResults = useMemo(() => {
    const groups = {};
    searchResults.forEach((res) => {
      if (!groups[res.type]) groups[res.type] = [];
      groups[res.type].push(res);
    });
    return groups;
  }, [searchResults]);

  const handleResultClick = (result) => {
    // Save to recent searches
    const updatedRecent = [
      result.title,
      ...recentSearches.filter(s => s !== result.title)
    ].slice(0, 5);
    setRecentSearches(updatedRecent);
    localStorage.setItem('admin_recent_searches', JSON.stringify(updatedRecent));

    setSearchOpen(false);
    setSearchQuery("");
    navigate(result.path);
  };

  const handleRecentClick = (term) => {
    setSearchQuery(term);
  };

  const clearRecent = () => {
    setRecentSearches([]);
    localStorage.removeItem('admin_recent_searches');
  };

  // Load admin data from localStorage
  useEffect(() => {
    const loadAdminData = () => {
      try {
        const adminUserStr = localStorage.getItem('admin_user');
        if (adminUserStr) {
          const adminUser = JSON.parse(adminUserStr);
          setAdminData(adminUser);
        }
      } catch (error) {
        debugError('Error loading admin data:', error);
      }
    };

    loadAdminData();

    // Listen for auth changes
    const handleAuthChange = () => {
      loadAdminData();
    };
    window.addEventListener('adminAuthChanged', handleAuthChange);

    return () => {
      window.removeEventListener('adminAuthChanged', handleAuthChange);
    };
  }, []);

  // Keyboard shortcut for search (Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.key === "Escape" && searchOpen) {
        setSearchOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [searchOpen]);

  // Focus search input when modal opens
  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);
    }
  }, [searchOpen]);

  // Handle logout
  const handleLogout = async () => {
    // Read the role before the session is cleared: franchise owners go back to their own login.
    const loginPath = isFranchiseSession() ? "/franchise/login" : "/admin/login";
    try {
      // Call backend logout API to clear refresh token cookie
      try {
        await adminAPI.logout();
      } catch (apiError) {
        // Continue with logout even if API call fails (network issues, etc.)
        debugWarn("Logout API call failed, continuing with local cleanup:", apiError);
      }

      // Clear admin authentication and preference data from localStorage
      clearModuleAuth('admin');
      localStorage.removeItem('admin_accessToken');
      localStorage.removeItem('admin_authenticated');
      localStorage.removeItem('admin_user');
      localStorage.removeItem('admin_sidebar_state');
      localStorage.removeItem('admin_recent_searches');

      // Clear sessionStorage if any
      sessionStorage.removeItem('adminAuthData');

      // Dispatch auth change event to notify other components
      window.dispatchEvent(new Event('adminAuthChanged'));

      // Navigate to admin login page
      navigate(loginPath, { replace: true });
    } catch (error) {
      // Even if there's an error, we should still clear local data and logout
      debugError("Error during logout:", error);

      // Clear local data anyway
      clearModuleAuth('admin');
      localStorage.removeItem('admin_accessToken');
      localStorage.removeItem('admin_authenticated');
      localStorage.removeItem('admin_user');
      localStorage.removeItem('admin_sidebar_state');
      localStorage.removeItem('admin_recent_searches');
      sessionStorage.removeItem('adminAuthData');
      window.dispatchEvent(new Event('adminAuthChanged'));

      // Navigate to login
      navigate(loginPath, { replace: true });
    }
  };

  const notificationCount = adminNotifications.length;
  const openNotificationsPage = () => {
    setNotificationsOpen(false);
    navigate("/admin/food/notifications");
  };

  return (
    <>
      <header
        className="sticky top-0 z-50 shrink-0 bg-white border-b border-neutral-200 shadow-sm"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-2 sm:px-6 sm:py-3">
          {/* Left: Logo and Mobile Menu */}
          <div className="flex min-w-0 items-center gap-1 sm:gap-3">
            <button
              onClick={onMenuClick}
              className="lg:hidden shrink-0 p-2 rounded-md text-neutral-700 hover:bg-neutral-100 hover:text-black transition-colors"
              aria-label="Toggle menu"
            >
              <Menu className="w-6 h-6" />
            </button>
            {/* Logo and Company Name */}
            <div className="flex min-w-0 items-center cursor-pointer" onClick={() => navigate('/admin')}>
              <div className="h-10 w-10 shrink-0 rounded-lg bg-white flex items-center justify-center overflow-hidden sm:h-12 sm:w-12">
                {businessSettings?.logo?.url ? (
                  <img
                    src={businessSettings.logo.url}
                    alt={businessSettings.companyName || "Company"}
                    className="h-9 w-9 object-contain sm:h-10 sm:w-10"
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none'
                    }}
                  />
                ) : (
                  <span className="text-sm font-bold text-neutral-900">
                    {(businessSettings?.companyName || 'T').charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <span className="hidden max-w-40 truncate text-red-600 font-extrabold text-xl ml-1 tracking-tight sm:block">
                {businessSettings?.companyName || "CityFood"}
              </span>
            </div>

            {/* Maintenance Mode Quick Toggle (platform-wide, so HQ only) */}
            {!isFranchiseSession() && (
            <div className="flex items-center pl-1 sm:pl-3 border-l border-neutral-200 ml-1 sm:ml-2">
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(businessSettings?.maintenanceMode)}
                aria-label="Toggle maintenance mode"
                onClick={handleToggleMaintenance}
                disabled={isUpdatingMaintenance}
                title={
                  businessSettings?.maintenanceMode
                    ? "Maintenance Mode is ACTIVE: Customer ordering is suspended. Click to turn OFF."
                    : "Maintenance Mode is OFF: Platform is live. Click to turn ON."
                }
                className={`group relative flex items-center gap-1.5 sm:gap-2 px-2.5 py-1 sm:py-1.5 rounded-full border transition-all duration-200 select-none ${
                  businessSettings?.maintenanceMode
                    ? "bg-amber-50 border-amber-300 text-amber-900 shadow-sm hover:bg-amber-100/80"
                    : "bg-neutral-50 border-neutral-200 text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                } ${isUpdatingMaintenance ? "opacity-70 cursor-wait" : "cursor-pointer"}`}
              >
                {/* Status Dot */}
                <span className="relative flex h-2 w-2 shrink-0">
                  {businessSettings?.maintenanceMode ? (
                    <>
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
                    </>
                  ) : (
                    <span className="inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  )}
                </span>

                {/* Label */}
                <span className="text-xs font-semibold tracking-tight hidden sm:inline">
                  Maintenance
                </span>

                {/* Status Tag */}
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded leading-none transition-colors ${
                    businessSettings?.maintenanceMode
                      ? "bg-amber-200 text-amber-900"
                      : "bg-neutral-200/80 text-neutral-600"
                  }`}
                >
                  {businessSettings?.maintenanceMode ? "ON" : "OFF"}
                </span>

                {/* Switch Graphic */}
                <div
                  className={`relative inline-flex h-4 w-7 sm:h-5 sm:w-9 shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out ${
                    businessSettings?.maintenanceMode ? "bg-amber-500" : "bg-neutral-300"
                  }`}
                >
                  {isUpdatingMaintenance ? (
                    <Loader2 className="absolute inset-0 m-auto h-2.5 w-2.5 sm:h-3 sm:w-3 animate-spin text-white" />
                  ) : (
                    <span
                      className={`pointer-events-none inline-block h-3 w-3 sm:h-3.5 sm:w-3.5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                        businessSettings?.maintenanceMode
                          ? "translate-x-3.5 sm:translate-x-4"
                          : "translate-x-0.5 sm:translate-x-1"
                      }`}
                    />
                  )}
                </div>
              </button>
            </div>
            )}
          </div>

          {/* Center: Search Bar */}
          <div className="hidden flex-1 justify-center max-w-md mx-4 md:flex xl:mx-8">
            <button
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-neutral-100 text-neutral-600 cursor-pointer hover:bg-neutral-200 transition-colors w-full border border-neutral-200"
            >
              <Search className="w-4 h-4 text-neutral-700" />
              <span className="text-sm flex-1 text-left text-neutral-700">Search</span>
              <span className="text-xs px-2 py-0.5 rounded bg-white text-neutral-600 border border-neutral-200">
                Ctrl+K
              </span>
            </button>
          </div>

          {/* Right: User Profile */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2 md:gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-neutral-50 text-neutral-700 md:hidden"
              aria-label="Search"
            >
              <Search className="h-5 w-5" />
            </button>
            <Popover open={notificationsOpen} onOpenChange={setNotificationsOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="relative h-10 w-10 rounded-full border border-neutral-200 bg-neutral-50 text-neutral-700 flex items-center justify-center hover:bg-neutral-100 transition-colors sm:h-11 sm:w-11"
                  aria-label="Notifications"
                >
                  <Bell className="w-5 h-5" />
                  {notificationCount > 0 && (
                    <span className="absolute top-2 right-2 min-w-4 h-4 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center px-1">
                      {notificationCount > 9 ? "9+" : notificationCount}
                    </span>
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-[calc(100vw-2rem)] sm:w-96 p-0 mt-2 border border-neutral-200 shadow-2xl rounded-2xl overflow-hidden" align="end">
                <div className="bg-white">
                  <div className="px-4 py-3 border-b border-neutral-200 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-neutral-900">Notifications</p>
                      <p className="text-xs text-neutral-500">Approval and support alerts</p>
                    </div>
                    <button
                      type="button"
                      onClick={openNotificationsPage}
                      className="text-xs font-semibold text-amber-600 hover:text-amber-700"
                    >
                      View all
                    </button>
                  </div>

                  <div className="max-h-96 overflow-y-auto">
                    {adminNotifications.length === 0 ? (
                      <div className="px-6 py-10 text-center flex flex-col items-center gap-2">
                        <BellOff className="w-9 h-9 text-neutral-300" />
                        <p className="text-sm text-neutral-500">No notifications yet</p>
                      </div>
                    ) : (
                      adminNotifications.slice(0, 8).map((item) => (
                        <button
                          key={item?.id}
                          type="button"
                          onClick={() => {
                            setNotificationsOpen(false);
                            if (item?.path) navigate(item.path);
                            else openNotificationsPage();
                          }}
                          className="w-full text-left px-4 py-4 border-b border-neutral-100 last:border-b-0 hover:bg-neutral-50 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-neutral-900 truncate">
                                {item?.title || "Notification"}
                              </p>
                              <p className="text-xs text-neutral-600 mt-1 line-clamp-2">
                                {item?.message || "-"}
                              </p>
                              <p className="text-[11px] text-neutral-400 mt-2">
                                {item?.metaLabel || item?.category || "Admin alert"}
                              </p>
                            </div>
                            <span className="shrink-0 text-[10px] text-neutral-400">
                              {item?.timeLabel || "Now"}
                            </span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            {/* User Profile */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <div className="flex items-center gap-2 pl-3 border-l border-neutral-200 cursor-pointer hover:bg-neutral-100 rounded-md px-2 py-1 transition-colors">

                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 md:hidden">
                    <User className="h-5 w-5" />
                  </div>

                  <div className="hidden md:block">
                    <p className="text-sm font-medium text-neutral-900">
                      {adminData?.name || (adminData?.role === "FRANCHISE_OWNER" ? "Franchise Owner" : "Admin User")}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {adminData?.email
                        ? (() => {
                          const [local, domain] = adminData.email.split("@");
                          return (
                            local[0] +
                            "*".repeat(Math.min(local.length - 1, 5)) +
                            "@" +
                            domain
                          );
                        })()
                        : "admin@example.com"}
                    </p>
                  </div>
                  <ChevronDown className="w-4 h-4 text-neutral-700 hidden md:block" />
                </div>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-64 bg-white border border-neutral-200 rounded-lg shadow-lg z-50 text-neutral-900 animate-in fade-in-0 zoom-in-95 duration-200 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
              >
                <div className="p-4 border-b border-neutral-200">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-neutral-100 flex items-center justify-center overflow-hidden border border-neutral-300">
                      {adminData?.profileImage ? (
                        <img
                          src={adminData.profileImage && adminData.profileImage.trim() ? adminData.profileImage : undefined}
                          alt={adminData.name || "Admin"}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-lg font-semibold text-neutral-600">
                          {adminData?.name
                            ? adminData.name
                              .split(" ")
                              .map((n) => n[0])
                              .join("")
                              .toUpperCase()
                              .substring(0, 2)
                            : "AD"}
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-neutral-900">
                        {adminData?.name || (adminData?.role === "FRANCHISE_OWNER" ? "Franchise Owner" : "Admin User")}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {adminData?.email
                          ? (() => {
                            const [local, domain] = adminData.email.split("@");
                            return (
                              local[0] +
                              "*".repeat(Math.min(local.length - 1, 5)) +
                              "@" +
                              domain
                            );
                          })()
                          : "admin@example.com"}
                      </p>
                    </div>
                  </div>
                </div>
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    className="cursor-pointer hover:bg-neutral-100 focus:bg-neutral-100"
                    onClick={() => navigate("/admin/food/profile")}
                  >
                    <User className="mr-2 w-4 h-4" />
                    <span>Profile</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer hover:bg-neutral-100 focus:bg-neutral-100"
                    onClick={() => navigate("/admin/food/settings")}
                  >
                    <Settings className="mr-2 w-4 h-4" />
                    <span>Settings</span>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="cursor-pointer text-red-600 hover:bg-red-50 focus:bg-red-50"
                  onClick={handleLogout}
                >
                  <LogOut className="mr-2 w-4 h-4" />
                  <span>Logout</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Search Modal */}
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="max-w-2xl p-0 bg-white opacity-0 data-[state=open]:opacity-100 data-[state=closed]:opacity-0 transition-opacity duration-200 ease-in-out data-[state=open]:scale-100 data-[state=closed]:scale-100 border border-neutral-200">
          <DialogHeader className="p-6 pb-4 border-b border-neutral-200">
            <DialogTitle className="text-xl font-semibold text-neutral-900">
              Universal Search
            </DialogTitle>
          </DialogHeader>
          <div className="p-6">
            <div className="relative mb-6">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
              <Input
                ref={searchInputRef}
                type="text"
                placeholder="Search orders, users, products, reports..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-4 py-3 text-base border-neutral-300 bg-white text-neutral-900 placeholder:text-neutral-500 focus:border-black focus:ring-black"
              />
            </div>

            {searchQuery.trim() === "" ? (
              <div className="space-y-4">
                <div className="text-sm text-neutral-500 mb-4">Quick Actions</div>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { icon: Package, label: "Orders", path: "/admin/food/orders/all" },
                    { icon: Users, label: "Users", path: "/admin/food/customers" },
                    { icon: UtensilsCrossed, label: "Products", path: "/admin/food/foods" },
                    { icon: FileText, label: "Reports", path: "/admin/food/transaction-report" },
                  ].map((action, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setSearchOpen(false);
                        navigate(action.path);
                      }}
                      className="flex items-center gap-3 p-4 rounded-lg border border-neutral-200 bg-white hover:border-neutral-300 hover:bg-neutral-50 transition-all"
                    >
                      <div className="p-2 rounded-md bg-black text-white">
                        <action.icon className="w-5 h-5" />
                      </div>
                      <span className="text-sm font-medium text-neutral-900">{action.label}</span>
                    </button>
                  ))}
                </div>
                {recentSearches.length > 0 && (
                  <div className="mt-6 pt-4 border-t border-neutral-200">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs text-neutral-500">Recent Searches</p>
                      <button onClick={clearRecent} className="text-[10px] text-red-500 hover:underline">Clear All</button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {recentSearches.map((term, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleRecentClick(term)}
                          className="px-3 py-1 text-xs bg-neutral-100 hover:bg-neutral-200 rounded-full text-neutral-700 transition-colors"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {isSearching ? (
                  <div className="text-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black mx-auto mb-3"></div>
                    <p className="text-sm text-neutral-500">Searching...</p>
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="text-center py-12">
                    <AlertCircle className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
                    <p className="text-sm text-neutral-500">No results found for "{searchQuery}"</p>
                  </div>
                ) : (
                  <>
                    <div className="text-sm text-neutral-600 mb-3 ml-1">
                      {searchResults.length} result{searchResults.length !== 1 ? "s" : ""} found
                    </div>
                    {Object.entries(groupedResults).map(([type, results]) => (
                      <div key={type} className="mb-4">
                        <div className="flex items-center gap-2 mb-2 px-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                            {type}s
                          </span>
                          <div className="h-px flex-1 bg-neutral-100"></div>
                        </div>
                        <div className="space-y-2">
                          {results.map((result, idx) => (
                            <button
                              key={`${type}-${idx}`}
                              onClick={() => handleResultClick(result)}
                              className="w-full flex items-center gap-3 p-3 rounded-xl border border-neutral-100 hover:border-neutral-200 hover:bg-neutral-50 transition-all text-left group"
                            >
                              <div className="w-10 h-10 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-500 group-hover:bg-white group-hover:text-black transition-colors">
                                {result.type === 'Order' && <Package className="w-5 h-5" />}
                                {result.type === 'User' && <User className="w-5 h-5" />}
                                {result.type === 'Restaurant' && <Building2 className="w-5 h-5" />}
                                {result.type === 'Product' && <Utensils className="w-5 h-5" />}
                                {result.type === 'Category' && <Grid className="w-5 h-5" />}
                                {result.type === 'Addon' && <PlusCircle className="w-5 h-5" />}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-neutral-900 truncate">
                                  {result.title}
                                </p>
                                <p className="text-xs text-neutral-500 truncate mt-0.5">
                                  {result.description}
                                </p>
                              </div>
                              <ArrowRight className="w-4 h-4 text-neutral-300 group-hover:text-black group-hover:translate-x-0.5 transition-all" />
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}





