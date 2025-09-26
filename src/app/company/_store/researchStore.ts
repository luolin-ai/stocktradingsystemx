import { useSyncExternalStore } from 'react';

export type ResearchMainTab = 'Morningstar Report' | 'AI Generated Report';
export type ResearchMobileSubTab = 'Report' | 'AI Content';

interface ResearchState {
	activeTab: ResearchMainTab;
	hasMorningstar: boolean;
	mobileSubTab: ResearchMobileSubTab;
}

const state: ResearchState = {
	activeTab: 'AI Generated Report',
	hasMorningstar: false,
	mobileSubTab: 'Report',
};

const listeners = new Set<() => void>();

function setState(partial: Partial<ResearchState>) {
	Object.assign(state, partial);
	listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

export function useResearchStore() {
	useSyncExternalStore(subscribe, () => state);
	return {
		activeTab: state.activeTab,
		hasMorningstar: state.hasMorningstar,
		mobileSubTab: state.mobileSubTab,
		setActiveTab: (t: ResearchMainTab) => setState({ activeTab: t }),
		setHasMorningstar: (v: boolean) => setState({ hasMorningstar: v }),
		setMobileSubTab: (v: ResearchMobileSubTab) => setState({ mobileSubTab: v }),
	};
} 