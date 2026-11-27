import { useState } from "react";
import { Admin, AppBar, CustomRoutes, Layout, Logout, Menu, MenuItemLink, Resource, TitlePortal, UserMenu, defaultTheme, usePermissions } from "react-admin";
import type { AppBarProps, LayoutProps, UserMenuProps } from "react-admin";
import { Route } from "react-router-dom";
import { DocumentTitle } from "./components/DocumentTitle";
import { AdminFooter } from "./components/AdminFooter";
import { browserRouterProvider } from "./routerProvider";
import { ProfilePage } from "./profile";
import { authProvider } from "./providers/authProvider";
import { dataProvider } from "./providers/dataProvider";
import { Dashboard } from "./dashboard";
import { LoginPage } from "./LoginPage";
import { PageCreate, PageEdit, PageList } from "./resources/pages";
import { PostCreate, PostEdit, PostList } from "./resources/posts";
import { ContentTypeList } from "./resources/content-types";
import {
  MediaCreate,
  MediaEdit,
  MediaList,
  MenuCreate,
  MenuEdit,
  MenuItemCreate,
  MenuItemEdit,
  MenuList,
  SettingsEdit,
  TaxonomyCreate,
  TaxonomyEdit,
  TaxonomyList,
  TermCreate,
  TermEdit,
  UserCreate,
  UserEdit,
  UserList,
} from "./resources/simple";

const iconProps = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

const PagesIcon = (props: any) => (
  <svg {...iconProps} {...props}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M16 13H8" /><path d="M16 17H8" /></svg>
);
const PostsIcon = (props: any) => (
  <svg {...iconProps} {...props}><path d="M4 4h16v16H4z" /><path d="M8 8h8" /><path d="M8 12h8" /><path d="M8 16h5" /></svg>
);
const TypesIcon = (props: any) => (
  <svg {...iconProps} {...props}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /></svg>
);
const MediaIcon = (props: any) => (
  <svg {...iconProps} {...props}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></svg>
);
const TaxonomiesIcon = (props: any) => (
  <svg {...iconProps} {...props}><path d="M20.59 13.41 12 22l-8.59-8.59A2 2 0 0 1 3 12V4a2 2 0 0 1 2-2h8a2 2 0 0 1 1.41.59z" /><circle cx="7.5" cy="7.5" r="1.5" /></svg>
);
const MenusIcon = (props: any) => (
  <svg {...iconProps} {...props}><line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="18" x2="20" y2="18" /></svg>
);
const SettingsIcon = (props: any) => (
  <svg {...iconProps} {...props}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.33 1V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1-.33H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .33-1V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 .33 1 1.7 1.7 0 0 0 1 .6 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 .6 1 1.7 1.7 0 0 0 1 .33H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1 .33 1.7 1.7 0 0 0-.51.34z" /></svg>
);
const UsersIcon = (props: any) => (
  <svg {...iconProps} {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
);



const HomeLinkIcon = (props: any) => (
  <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5 9.5V21h14V9.5" />
    <path d="M9 21v-6h6v6" />
  </svg>
);

const ProfileIcon = (props: any) => (
  <svg {...iconProps} {...props}><circle cx="12" cy="8" r="4" /><path d="M4 20a8 8 0 0 1 16 0" /></svg>
);

const MyUserMenu = (props: UserMenuProps) => (
  <UserMenu {...props}>
    <MenuItemLink to="/account" primaryText="Profile" leftIcon={<ProfileIcon />} />
    <Logout />
  </UserMenu>
);

const MyAppBar = (props: AppBarProps) => (
  <AppBar {...props} userMenu={<MyUserMenu />}>
    <a
      href="/"
      title="Home"
      aria-label="Home"
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 32,
        height: 32,
        marginRight: 8,
        color: "inherit",
        textDecoration: "none",
        borderRadius: 4,
      }}
    >
      <HomeLinkIcon />
    </a>
    <TitlePortal />
  </AppBar>
);

const UploadIcon = (props: any) => (
  <svg {...iconProps} {...props}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
);
const LibraryIcon = (props: any) => (
  <svg {...iconProps} {...props}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /></svg>
);

const MyMenu = (props: any) => {
  const [mediaOpen, setMediaOpen] = useState(false);
  const { permissions } = usePermissions();
  return (
    <Menu {...props}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "12px 8px 8px",
        }}
      >
        <img src="/favicon.svg" alt="Logo" width={48} height={48} style={{ width: 48, height: 48, objectFit: "contain" }} />
      </div>
      <Menu.DashboardItem />
      <Menu.ResourceItem name="pages" />
      <Menu.ResourceItem name="posts" />
      <Menu.Item
        to="/media"
        primaryText={mediaOpen ? "Media ▾" : "Media ▸"}
        leftIcon={<MediaIcon />}
        onClick={(e: any) => {
          e.preventDefault();
          setMediaOpen((v) => !v);
        }}
      />
      {mediaOpen ? (
        <div style={{ paddingLeft: 16 }}>
          <Menu.Item to="/media" primaryText="Library" leftIcon={<LibraryIcon />} />
          <Menu.Item to="/media/create" primaryText="Upload" leftIcon={<UploadIcon />} />
        </div>
      ) : null}
      <Menu.ResourceItem name="taxonomies" />
      <Menu.ResourceItem name="menus" />
      {permissions?.isAdmin ? <Menu.ResourceItem name="content-types" /> : null}
      {permissions?.isAdmin ? <Menu.ResourceItem name="users" /> : null}
      {permissions?.isAdmin ? <Menu.ResourceItem name="settings" /> : null}
    </Menu>
  );
};

const MyLayout = (props: LayoutProps) => (
  <>
    <DocumentTitle />
    <Layout
      {...props}
      appBar={MyAppBar}
      menu={MyMenu}
      sx={{ "& #main-content": { paddingBottom: "var(--admin-footer-height)" } }}
    />
    <AdminFooter />
  </>
);

const theme = {
  ...defaultTheme,
  palette: {
    ...defaultTheme.palette,
    secondary: {
      ...(defaultTheme.palette as any)?.secondary,
      main: "#1e1e1e",
      dark: "#141414",
      light: "#333333",
      contrastText: "#ffffff",
    },
  },
  components: {
    ...defaultTheme.components,
    MuiAppBar: {
      ...((defaultTheme.components as any)?.MuiAppBar ?? {}),
      styleOverrides: {
        ...(((defaultTheme.components as any)?.MuiAppBar?.styleOverrides as any) ?? {}),
        colorSecondary: {
          ...((((defaultTheme.components as any)?.MuiAppBar?.styleOverrides as any)?.colorSecondary as any) ?? {}),
          backgroundColor: "#1e1e1e",
          color: "#fff",
        },
      },
    },
    RaAppBar: {
      ...((defaultTheme.components as any)?.RaAppBar ?? {}),
      styleOverrides: {
        ...(((defaultTheme.components as any)?.RaAppBar?.styleOverrides as any) ?? {}),
        toolbar: {
          ...((((defaultTheme.components as any)?.RaAppBar?.styleOverrides as any)?.toolbar as any) ?? {}),
          backgroundColor: "#1e1e1e",
          color: "#fff",
        },
      },
    },
  },
} as any;

export function AdminApp() {
  const basename = typeof window !== "undefined" && window.location.pathname.startsWith("/editor") ? "/editor" : "/admin";
  return (
    <Admin
      title="Admin"
      theme={theme}
      layout={MyLayout}
      dataProvider={dataProvider}
      authProvider={authProvider}
      loginPage={LoginPage}
      dashboard={Dashboard}
      routerProvider={browserRouterProvider}
      basename={basename}
      requireAuth
      disableTelemetry
    >
      {(permissions: any) => (
        <>
          <CustomRoutes>
            <Route path="/account" element={<ProfilePage />} />
          </CustomRoutes>
          <Resource name="pages" options={{ label: "Pages" }} list={PageList} edit={PageEdit} create={PageCreate} icon={PagesIcon} />
          <Resource name="posts" options={{ label: "Posts" }} list={PostList} edit={PostEdit} create={PostCreate} icon={PostsIcon} />
          <Resource name="media" options={{ label: "Media" }} list={MediaList} edit={MediaEdit} create={MediaCreate} icon={MediaIcon} />
          <Resource name="taxonomies" options={{ label: "Taxonomies" }} list={TaxonomyList} edit={TaxonomyEdit} create={TaxonomyCreate} icon={TaxonomiesIcon} />
          <Resource name="terms" options={{ label: "Terms" }} edit={TermEdit} create={TermCreate} />
          <Resource name="menus" options={{ label: "Menus" }} list={MenuList} edit={MenuEdit} create={MenuCreate} icon={MenusIcon} />
          <Resource name="menu-items" options={{ label: "Menu items" }} edit={MenuItemEdit} create={MenuItemCreate} />
          {permissions?.isAdmin ? <Resource name="content-types" options={{ label: "Content types" }} list={ContentTypeList} icon={TypesIcon} /> : null}
          {permissions?.isAdmin ? <Resource name="users" options={{ label: "Users" }} list={UserList} edit={UserEdit} create={UserCreate} icon={UsersIcon} /> : null}
          {permissions?.isAdmin ? <Resource name="settings" options={{ label: "Settings" }} list={SettingsEdit} edit={SettingsEdit} icon={SettingsIcon} /> : null}
        </>
      )}
    </Admin>
  );
}
