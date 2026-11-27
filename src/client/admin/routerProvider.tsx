import { createContext, useContext, useState, type ReactNode } from "react";
import {
  createBrowserRouter,
  RouterProvider as ReactRouterProvider,
  useInRouterContext,
} from "react-router-dom";
import { reactRouterProvider, type RouterProvider } from "react-admin";

const RouterChildrenContext = createContext<ReactNode>(null);
const RouterChildren = () => <>{useContext(RouterChildrenContext)}</>;

function InternalRouter({ children, basename }: { children: ReactNode; basename?: string }) {
  const [router] = useState(() =>
    createBrowserRouter([{ path: "*", element: <RouterChildren /> }], { basename }),
  );
  return (
    <RouterChildrenContext.Provider value={children}>
      <ReactRouterProvider router={router} />
    </RouterChildrenContext.Provider>
  );
}

function RouterWrapper({ children, basename }: { children: ReactNode; basename?: string }) {
  const inRouter = useInRouterContext();
  if (inRouter) return <>{children}</>;
  return (
    <InternalRouter key={basename} basename={basename}>
      {children}
    </InternalRouter>
  );
}

/** React-Admin router provider using the HTML5 History API instead of hash URLs. */
export const browserRouterProvider: RouterProvider = {
  ...reactRouterProvider,
  RouterWrapper,
};
