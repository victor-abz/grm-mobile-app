import React from 'react';
import AuthStack from '../screens/Auth';

// Signed-out users go straight to the sign-in screen (with its language
// switch); there is no separate onboarding step any more.
const PublicRoutes = () => <AuthStack />;

export default PublicRoutes;
