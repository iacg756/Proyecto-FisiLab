import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { CuestionarioScreen, FisicaHomeScreen } from '../modules/fisica';
import { navigationOptions } from '../config/theme';
import LeccionDetalleScreen from '../modules/fisica/screens/LeccionDetalleScreen';
import ProgresoScreen from '../modules/fisica/screens/ProgresoScreen';
import GlosarioScreen from '../modules/fisica/screens/GlosarioScreen';
import LogoutButton from '../shared/components/LogoutButton';

const Stack = createNativeStackNavigator();
export default function StudentNavigator() {
  return (
    <Stack.Navigator screenOptions={{ ...navigationOptions, headerRight: () => <LogoutButton /> }}>
      <Stack.Screen
        name="Fisica"
        component={FisicaHomeScreen}
        options={{ title: 'FisiLab · Física' }}
      />
      <Stack.Screen
        name="LeccionDetalle"
        component={LeccionDetalleScreen}
        options={{ title: 'Detalle de lección' }}
      />
      <Stack.Screen
        name="Cuestionario"
        component={CuestionarioScreen}
        options={{ title: 'Cuestionario' }}
      />
      <Stack.Screen name="Progreso" component={ProgresoScreen} options={{ title: 'Mi progreso' }} />
      <Stack.Screen
        name="Glosario"
        component={GlosarioScreen}
        options={{ title: 'Glosario de Física' }}
      />
    </Stack.Navigator>
  );
}
