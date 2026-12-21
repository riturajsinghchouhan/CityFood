// Pull-to-refresh for whole screens. withScreenRefresh() wraps a screen; swiping down on its
// main list remounts the screen (so every screen-local fetch runs again) while the spinner
// shows for a moment. ScreenRefreshControl is the refreshControl to hand to that list.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { RefreshControl } from "react-native";

const RefreshContext = createContext(null);
const SPINNER_MS = 900;

export function withScreenRefresh(Screen) {
  function Refreshable(props) {
    const [refreshKey, setRefreshKey] = useState(0);
    const [refreshing, setRefreshing] = useState(false);
    const timer = useRef(null);
    useEffect(() => () => clearTimeout(timer.current), []);
    const onRefresh = useCallback(() => {
      setRefreshing(true);
      setRefreshKey((k) => k + 1);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setRefreshing(false), SPINNER_MS);
    }, []);
    return (
      <RefreshContext.Provider value={{ refreshing, onRefresh }}>
        <Screen key={refreshKey} {...props} />
      </RefreshContext.Provider>
    );
  }
  Refreshable.displayName = `withScreenRefresh(${Screen.displayName || Screen.name || "Screen"})`;
  return Refreshable;
}

// Usage: <ScrollView refreshControl={<ScreenRefreshControl />} />. Renders nothing special
// outside a withScreenRefresh() screen: the control just never fires.
export function ScreenRefreshControl(props) {
  const ctx = useContext(RefreshContext);
  return (
    <RefreshControl
      {...props}
      refreshing={ctx?.refreshing ?? false}
      onRefresh={ctx?.onRefresh}
      colors={["#dc2626"]}
      tintColor="#dc2626"
    />
  );
}
