import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Text } from 'react-native';

import MyCardScreen from '../screens/MyCardScreen';
import ContactsScreen from '../screens/ContactsScreen';
import ContactDetailScreen from '../screens/ContactDetailScreen';
import BeamScreen from '../screens/BeamScreen';
import ReceiveScreen from '../screens/ReceiveScreen';
import InboxScreen from '../screens/InboxScreen';
import ScanCardScreen from '../screens/ScanCardScreen';
import ConfirmContactScreen from '../screens/ConfirmContactScreen';
import QrShowScreen from '../screens/QrShowScreen';
import QrScanScreen from '../screens/QrScanScreen';

export type RootStackParamList = {
  Tabs: undefined;
  ContactDetail: { contactId: string };
  ScanCard: undefined;
  ConfirmContact: { inboxId?: string; scanned?: boolean };
  Beam: undefined;
  Receive: undefined;
  QrShow: undefined;
  QrScan: undefined;
};

export type TabParamList = {
  MyCard: undefined;
  Contacts: undefined;
  Inbox: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

function Tabs() {
  return (
    <Tab.Navigator screenOptions={{ headerShown: false }}>
      <Tab.Screen
        name="MyCard"
        component={MyCardScreen}
        options={{ tabBarLabel: 'My Card', tabBarIcon: () => <Text>🪪</Text> }}
      />
      <Tab.Screen
        name="Contacts"
        component={ContactsScreen}
        options={{ tabBarLabel: 'Contacts', tabBarIcon: () => <Text>👥</Text> }}
      />
      <Tab.Screen
        name="Inbox"
        component={InboxScreen}
        options={{ tabBarLabel: 'Inbox', tabBarIcon: () => <Text>📥</Text> }}
      />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
        <Stack.Screen name="ContactDetail" component={ContactDetailScreen} options={{ title: 'Contact' }} />
        <Stack.Screen name="ScanCard" component={ScanCardScreen} options={{ title: 'Scan Business Card' }} />
        <Stack.Screen name="ConfirmContact" component={ConfirmContactScreen} options={{ title: 'Review Contact' }} />
        <Stack.Screen name="Beam" component={BeamScreen} options={{ title: 'Beam My Card' }} />
        <Stack.Screen name="Receive" component={ReceiveScreen} options={{ title: 'Receive Card' }} />
        <Stack.Screen name="QrShow" component={QrShowScreen} options={{ title: 'My QR Code' }} />
        <Stack.Screen name="QrScan" component={QrScanScreen} options={{ title: 'Scan QR Code' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
