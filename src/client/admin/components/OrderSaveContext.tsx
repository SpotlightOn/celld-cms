import { createContext, useContext, useMemo, useRef, useState } from "react";

export type OrderEntry = {
  hasPending: boolean;
  saving: boolean;
  save: () => Promise<void>;
  discard: () => void;
};

type Actions = {
  register: (key: string, entry: OrderEntry) => void;
  unregister: (key: string) => void;
};

type State = {
  hasPending: boolean;
  saving: boolean;
  saveAll: () => Promise<void>;
  discardAll: () => void;
  version: number;
};

// Actions must keep a stable identity: trees register in an effect that depends
// on the context value. A changing value would re-run the effect, whose cleanup
// unregisters and changes the value again - an endless render loop.
const ActionsContext = createContext<Actions | null>(null);
const StateContext = createContext<State | null>(null);

export function OrderSaveProvider({ children }: { children: React.ReactNode }) {
  const entriesRef = useRef(new Map<string, OrderEntry>());
  const [version, setVersion] = useState(0);

  const actions = useMemo<Actions>(
    () => ({
      register: (key, entry) => {
        entriesRef.current.set(key, entry);
        setVersion((v) => v + 1);
      },
      unregister: (key) => {
        entriesRef.current.delete(key);
        setVersion((v) => v + 1);
      },
    }),
    [],
  );

  const state = useMemo<State>(() => {
    const list = [...entriesRef.current.values()];
    return {
      hasPending: list.some((e) => e.hasPending),
      saving: list.some((e) => e.saving),
      saveAll: async () => {
        for (const e of entriesRef.current.values()) {
          if (e.hasPending) await e.save();
        }
      },
      discardAll: () => {
        for (const e of entriesRef.current.values()) {
          if (e.hasPending) e.discard();
        }
      },
      version,
    };
  }, [version]);

  return (
    <ActionsContext.Provider value={actions}>
      <StateContext.Provider value={state}>{children}</StateContext.Provider>
    </ActionsContext.Provider>
  );
}

/** Stable register/unregister actions. Use in effects that register entries. */
export function useOrderSaveActions() {
  return useContext(ActionsContext);
}

/** Reactive order-save state. Use in components that read hasPending/saving. */
export function useOrderSaveContext(): (Actions & State) | null {
  const actions = useContext(ActionsContext);
  const state = useContext(StateContext);
  if (!actions || !state) return null;
  return { ...actions, ...state };
}
