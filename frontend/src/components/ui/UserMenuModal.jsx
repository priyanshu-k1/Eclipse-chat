import { useRef, useEffect, useState, useId } from "react";
import {X,ChevronLeft,ChevronRight,User,Laptop,LogOut,
Trash2,FileText,BookText,ShieldCheck,Terminal,Bug,Image as ImageIcon,QrCode
,IdCard
} from "lucide-react";
import EditProfileModal from "../ui/EditProfileModal";
import SessionManagementModal from "../ui/SessionManagementModal";
import DevicesPanel from "../ui/DevicesPanel";
import LegalitiesModal from "../ui/LegalitiesModal";
import ThemeToggle from "../ui/ThemeToggle";
import DeveloperInfo from "../ui/DeveloperInfo";
import BugAndReportSection from "../ui/BugAndReportSection";
import WallpaperToggle from "../ui/WallpaperToggle";
import DeleteAccountModal from "../ui/DeleteAccountModal";
import ShareQrPanel from "../ui/ShareQrPanel";

const API_BASE =  import.meta.env.VITE_API_URL ||  "http://localhost:5001/api";

const BrandMark = ({ size = 48, className = "" }) => {
  const maskId = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <defs>
        <mask id={maskId}>
          <rect width="24" height="24" fill="white" />
          <circle cx="15.5" cy="9" r="8" fill="black" />
        </mask>
      </defs>
      <circle cx="11.5" cy="12.5" r="9" fill="currentColor" mask={`url(#${maskId})`} />
    </svg>
  );
};

const getInitials = (name) => {
  if (!name) return "?";
  return name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .substring(0, 2);
};

const VIEW_TITLES = {
  share: "Share ID & QR code",
  wallpaper: "Wallpaper",
  edit: "Edit profile",
  sessions: "Sessions",
  devices: "Devices & encryption",
  terms: "Terms of service",
  privacy: "Privacy policy",
  delete: "Delete account",
  helpsupport: "Help & support",
  Developer : "Developer details",
  BugAndSupport :"Bug report & support",

};

const GROUPS = [
  {
    title: "Appearance",
    items: [
      { id: "wallpaper", title: "Wallpaper", description: "Choose your chat background.", Icon: ImageIcon },
    ],
  },
  {
    title: "Account",
    items: [
      { id: "share", title: "Share ID & QR code", description: "Show your QR code or share on WhatsApp.", Icon: QrCode },
      { id: "edit", title: "Edit profile", description: "Update your name, password and avatar.", Icon: User },
      { id: "sessions", title: "Sessions", description: "See and manage where you're signed in.", Icon: Laptop },
      { id: "devices", title: "Devices & encryption", description: "Linked devices and your recovery code.", Icon: ShieldCheck },
    ],
  },
  {
    title: "Legal",
    items: [
      { id: "terms", title: "Terms of service", description: "Read our terms of service.", Icon: FileText },
      { id: "privacy", title: "Privacy policy", description: "Read our privacy policy.", Icon: BookText },
    ],
  },
  {
    title: "Session",
    items: [
      { id: "logout", title: "Log out", description: "Sign out of this device.", Icon: LogOut },
      {
        id: "delete",
        title: "Delete account",
        description: "Permanently remove your account and data.",
        Icon: Trash2,
        destructive: true,
      },
    ],
  },
  {
    title: "More from Eclipse",
    items: [
      { id: "BugAndSupport", title: "Bug report & support", description: "Report bugs and get support.", Icon: Bug },
      { id: "Developer", title: "Developer details", description: "Get in touch with the developer.", Icon: Terminal },
    ],
  }
];

const UserMenuModal = ({ isOpen, onClose, user: propUser, onLogout, onDeleteAccount, initialView = "home" }) => {
  const [view, setView] = useState("home");
  const titleId = useId();
  const closeRef = useRef(null);
  const cancelLogoutRef = useRef(null);
  const historyDepthRef = useRef(0);
  const skipPopRef = useRef(false);
  const [wasOpen, setWasOpen] = useState(isOpen);

  if (wasOpen !== isOpen) {
    setWasOpen(isOpen);
    setView(isOpen ? initialView : "home");
  }

  const historyDepth = !isOpen ? 0 : view === "home" ? 1 : 2;

  useEffect(() => {
    const onPopState = () => {
      if (skipPopRef.current) {
        skipPopRef.current = false;
        return;
      }
      if (historyDepthRef.current === 0) return;
      historyDepthRef.current -= 1;
      if (view !== "home") setView("home");
      else onClose();
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [onClose, view]);

  useEffect(() => {
    const current = historyDepthRef.current;
    if (historyDepth > current) {
      for (let depth = current + 1; depth <= historyDepth; depth += 1) {
        window.history.pushState({ ...window.history.state, userMenuDepth: depth }, "");
      }
    } else if (historyDepth < current && window.history.state?.userMenuDepth) {
      skipPopRef.current = true;
      window.history.go(historyDepth - current);
    }
    historyDepthRef.current = historyDepth;
  }, [historyDepth]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (view === "logout") setView("home");
      else onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose, view]);

  useEffect(() => {
    if (isOpen) closeRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (view === "logout") cancelLogoutRef.current?.focus();
  }, [view]);
  useEffect(() => {
    window.openEditProfile = () => setView("edit");
    return () => {
      delete window.openEditProfile;
    };
  }, []);

 

  const handleUpdateProfile = async (updateData) => {
    try {
      const token = localStorage.getItem("token");
      const successMessages = [];
      const request = (path, body) =>
        fetch(`${API_BASE}/users/${path}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(body),
        });

      if (updateData.displayName) {
        const res = await request("update-displayName", { displayName: updateData.displayName });
        const data = await res.json();
        if (!res.ok) return { success: false, message: data.message };
        successMessages.push("Username updated successfully");
      }

      if (updateData.currentPassword && updateData.newPassword) {
        const res = await request("update-password", {
          oldPassword: updateData.currentPassword,
          newPassword: updateData.newPassword,
        });
        const data = await res.json();
        if (!res.ok) return { success: false, message: data.message };
        successMessages.push("Password updated successfully");
      }

      if (updateData.avatarSettings) {
        const { character, font, backgroundColor, foregroundColor, useGradient, gradientColor } =
          updateData.avatarSettings;
        const cleanBg = backgroundColor?.replace("#", "") || "3B82F6";
        const cleanFg = foregroundColor?.replace("#", "") || "FFFFFF";
        const cleanGradient = gradientColor?.replace("#", "") || "9333EA";
        const bgParam = useGradient ? `${cleanBg},${cleanGradient}` : cleanBg;
        const displayChar = character || "EC";
        const fontName = font || "Montserrat";
        const avatarUrl = `https://placehold.co/120x120/${bgParam}/${cleanFg}?text=${encodeURIComponent(
          displayChar
        )}&font=${encodeURIComponent(fontName)}`;

        const res = await request("update-profilePic", { avatar: avatarUrl });
        const data = await res.json();
        if (!res.ok) return { success: false, message: data.message };
        successMessages.push("Avatar updated successfully");
      }

      return {
        success: true,
        message: successMessages.length > 0 ? successMessages.join(", ") : "Profile updated successfully",
      };
    } catch (error) {
      console.error("Update profile error:", error);
      return { success: false, message: "Network error. Please try again." };
    }
  };

  if (!isOpen) return null;

  const showPane = view !== "home" && view !== "logout";
  const paneTitle = VIEW_TITLES[view];
  const displayName = propUser?.displayName || "User";

  return (
    <>
      <div
        className="modal modal-open modal-bottom bg-scrim! sm:modal-middle"
        onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="modal-box anim-dialog flex h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-b-none rounded-t-xl border border-line bg-elevated p-0 text-fg shadow-dialog sm:h-160 sm:max-h-[90dvh] sm:rounded-xl"
        >
          <h2 id={titleId} className="sr-only">
            Account and settings
          </h2>

          <div className="flex min-h-0 flex-1">
            <nav
              aria-label="Account and settings"
              className={`${view === "home" || view === "logout" ? "flex" : "hidden"} min-h-0 w-full flex-col md:flex md:w-[20rem] md:shrink-0 md:border-r md:border-line`}
            >
              <div className="flex items-center gap-4 px-6 pb-4 pt-6">
               <div className="avatar h-16 w-16 shrink-0 text-title-3 select-none">
                  {propUser?.avatar ? (
                    <img
                      src={propUser.avatar}
                      alt=""
                      draggable={false}
                      onDragStart={(e) => e.preventDefault()}
                      className="h-full w-full object-cover select-none pointer-events-none"
                    />
                  ) : (
                    <span aria-hidden="true">{getInitials(propUser?.displayName)}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1"
                  aria-label="Eclipse ID"
                
                  >
                  <p className="truncate text-title-3 text-fg" title={displayName}>
                    {displayName}
                  </p>
                  <div className="mt-1 inline-flex max-w-full items-center gap-1.5 rounded-full border border-fg-muted/15 bg-selected/50 px-2 py-0.5">
                    <IdCard size={14} strokeWidth={1.5} className="shrink-0 text-accent" aria-hidden="true" />
                    <span
                      className={`truncate font-mono text-xs ${
                        propUser?.eclipseId ? "text-fg-muted" : "text-fg-subtle"
                      }`}
                      title={propUser?.eclipseId || ""}
                    >
                      {propUser?.eclipseId || "No ID"}
                    </span>
                  </div>
                </div>
               <button
                  type="button"
                  className="btn-sm text-fg-muted hover:text-danger/80 shrink-0 md:hidden hover:rotate-90 transition-transform duration-150"
                  onClick={onClose}
                  aria-label="Close"
                >
                  <X size={24} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
                {GROUPS.map(({ title, items }) => (
                  <section key={title} className="mt-4 first:mt-0">
                    <h3 className="settings-title px-2 text-caption! font-medium! text-fg-muted">{title}</h3>
                    {title === "Appearance" && <ThemeToggle />}
                    
                    <div className={`settings-group ${title === "Appearance" ? "mt-2" : ""}`}>
                      {items.map(({ id, title: itemTitle, description, Icon, destructive }) => {
                        const selected = view === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            className={`settings-row w-full text-left transition-colors duration-120 hover:bg-hover ${
                              selected ? "bg-selected" : ""
                            }`}
                            aria-current={selected ? "true" : undefined}
                            onClick={() => setView(id)}
                          >
                            <Icon
                              size={16}
                              strokeWidth={1.5}
                              className={`shrink-0 ${destructive ? "text-danger" : "text-fg-muted"}`}
                              aria-hidden="true"
                            />
                            <span className="min-w-0 flex-1">
                              <span className={`settings-row-title block ${destructive ? "text-danger!" : ""}`}>
                                {itemTitle}
                              </span>
                              <span className="settings-row-desc block truncate">{description}</span>
                            </span>
                            <ChevronRight
                              size={16}
                              strokeWidth={1.5}
                              className="shrink-0 text-fg-subtle md:hidden"
                              aria-hidden="true"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))}
                <footer className="mt-6 border-t border-fg-muted/15 px-2 pt-4 flex items-center justify-between flex-col">
                  <div className="flex items-center gap-2 text-xs font-medium text-accent">
                    <BrandMark className="h-4 w-4 shrink-0" />
                    <span>Eclipse Chat</span>
                  </div>
                  <p className="mt-1 text-[11px] text-fg-subtle">
                    &copy; {new Date().getFullYear()} All rights reserved.
                  </p>
                </footer>
              </div>
            </nav>
            <section
              aria-label={paneTitle || "Details"}
              className={`${showPane ? "flex" : "hidden"} min-h-0 min-w-0 flex-1 flex-col md:flex`}
            >
              <div className="flex min-h-14 items-center gap-2 border-b border-line px-4">
                <button
                  type="button"
                  className="btn btn-ghost btn-icon btn-sm md:hidden"
                  onClick={() => setView("home")}
                  aria-label="Back"
                >
                  <ChevronLeft size={20} strokeWidth={1.5} aria-hidden="true" />
                </button>
                <p className="min-w-0 flex-1 truncate text-title-3 text-fg">{paneTitle || ""}</p>
                <button
                  ref={closeRef}
                  type="button"
                  className="text-fg-muted hover:text-danger/80 hidden shrink-0 md:inline-flex hover:rotate-90 transition-transform duration-150"
                  onClick={onClose}
                  aria-label="Close"
                >
                  <X size={24} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>

              <div className="relative min-h-0 flex-1 overflow-y-auto">
                {(view === "home" || view === "logout") && (
                  <div className="empty-state h-full">
                    <BrandMark size={48} className="text-accent opacity-40" />
                    <p className="text-body text-fg-muted">Select a setting.</p>
                  </div>
                )}

                {view === "wallpaper" && <WallpaperToggle className="p-4 sm:p-6" onExit={() => onClose()} />}
                <ShareQrPanel isOpen={view === "share"} user={propUser} />
                <SessionManagementModal isOpen={view === "sessions"} onClose={() => setView("home")} />
                <DevicesPanel isOpen={view === "devices"} />
                <LegalitiesModal isOpen={view === "terms" || view === "privacy"} type={view === "privacy" ? "privacy" : "terms"} />
                <DeveloperInfo isOpen={view === "Developer"} />
                <DeleteAccountModal
                  isOpen={view === "delete"}
                  onClose={() => setView("home")}
                  onDeleteAccount={onDeleteAccount}
                />
                
                <EditProfileModal
                  isOpen={view === "edit"}
                  onClose={() => setView("home")}
                  user={propUser}
                  onUpdateProfile={handleUpdateProfile}
                />
                <BugAndReportSection isOpen={view === "BugAndSupport"} onClose={() => setView("home")} />
                  
              </div>
            </section>
          </div>
        </div>
        
      </div>
      {view === "logout" && (
        <div
          className="modal modal-open z-1100! bg-scrim!"
          onMouseDown={(e) => e.target === e.currentTarget && setView("home")}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={`${titleId}-logout`}
            className="modal-box anim-dialog w-full max-w-100 rounded-xl border border-line bg-elevated p-6 text-fg shadow-dialog"
          >
            <h3 id={`${titleId}-logout`} className="text-title-2 text-fg">
              Log out?
            </h3>
            <p className="mt-2 text-body text-fg-muted">You'll need to sign in again to read your messages on this device.</p>
            <div className="dialog-actions">
              <button
                ref={cancelLogoutRef}
                type="button"
                className="btn rounded-xl bg-accent/10 text-accent hover:bg-accent/20"
                onClick={() => setView("home")}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn rounded-xl btn-error "
                onClick={() => {
                  setView("home");
                  onLogout();
                  onClose();
                }}
              >
                Log out
              </button>
            </div>
          </div>
        </div>
        
      )}
      
    </>
  );
};

export default UserMenuModal;