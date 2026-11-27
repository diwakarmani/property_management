import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import MainTabNavigator, { TAB_BAR_BOTTOM_PADDING, TAB_BAR_HEIGHT } from '../MainTabNavigator';

jest.mock('@/utils/withLayout', () => ({ withLayout: (Component: any) => Component }));
jest.mock('@/screens/home/HomeScreen', () => () => null);
jest.mock('@/screens/search/SearchScreen', () => () => null);
jest.mock('@/screens/property/ViewMoreScreen', () => () => null);
jest.mock('@/screens/property/PropertyDetailsScreen', () => () => null);
jest.mock('@/screens/property/ContactAgentScreen', () => () => null);
jest.mock('@/screens/realtor/RealtorProfileScreen', () => () => null);
jest.mock('@/screens/inquiry/RateRealtorScreen', () => () => null);
jest.mock('@/screens/favorites/FavoritesScreen', () => () => null);
jest.mock('@/screens/favorites/CompareScreen', () => () => null);
jest.mock('../ProfileStackNavigator', () => () => null);

// S17, found on an Android 15 phone: the tab bar sat under the system navigation bar
// because its fixed height dropped the bottom inset.
const renderWithBottomInset = (bottom: number) =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom },
      }}
    >
      <NavigationContainer>
        <MainTabNavigator />
      </NavigationContainer>
    </SafeAreaProvider>,
  );

const tabBarStyleOf = (screen: ReturnType<typeof render>) => {
  const profileTab = screen.getByText('Profile');
  let node: any = profileTab;
  // Walk up to the view that carries the bar's height.
  while (
    node &&
    !(
      StyleSheet.flatten(node.props?.style)?.height > 0 &&
      StyleSheet.flatten(node.props.style).borderTopWidth
    )
  ) {
    node = node.parent;
  }
  return StyleSheet.flatten(node?.props.style);
};

describe('main tab bar and the system navigation bar', () => {
  it('grows by the bottom inset so the tabs sit above Android navigation buttons', () => {
    const style = tabBarStyleOf(renderWithBottomInset(48));
    expect(style.height).toBe(TAB_BAR_HEIGHT + 48);
    expect(style.paddingBottom).toBe(TAB_BAR_BOTTOM_PADDING + 48);
  });

  it('keeps the original size when there is no inset', () => {
    const style = tabBarStyleOf(renderWithBottomInset(0));
    expect(style.height).toBe(TAB_BAR_HEIGHT);
    expect(style.paddingBottom).toBe(TAB_BAR_BOTTOM_PADDING);
  });
});
