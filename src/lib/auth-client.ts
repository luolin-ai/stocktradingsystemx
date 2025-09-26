import { createAuthClient } from 'better-auth/react';

const getBaseURL = () => {
	if (typeof window !== 'undefined') return '';
	return process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_BETTER_AUTH_URL || '';
};

export const authClient = createAuthClient({
	baseURL: getBaseURL(),
});

export const { signIn, signUp, useSession, signOut } = authClient; 