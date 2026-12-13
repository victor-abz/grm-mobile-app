import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import Login from './Login/Login';
import ActivateAccount from './ActivateAccount/ActivateAccount';
import ForgotPassword from './ForgotPassword/ForgotPassword';
import { colors } from '../../utils/colors';

const Stack = createStackNavigator();
const defaultHeaderOptions = {
  title: '',
  headerTintColor: colors.primary,
  headerStyle: { shadowColor: 'transparent', elevation: 0 },
};

// Sign-in is the first screen; activation and password reset open from its
// links and come back to it.
const AuthStack = () => (
  <Stack.Navigator
    initialRouteName="Login"
    screenOptions={{
      headerBackTitleVisible: false,
    }}
  >
    <Stack.Screen name="Login" component={Login} options={{ headerShown: false }} />
    <Stack.Screen
      name="ActivateAccount"
      component={ActivateAccount}
      options={defaultHeaderOptions}
    />
    <Stack.Screen name="ForgotPassword" component={ForgotPassword} options={defaultHeaderOptions} />
  </Stack.Navigator>
);

export default AuthStack;
