import { createNativeStackNavigator } from '@react-navigation/native-stack';
import TeacherHomeScreen from '../app/screens/TeacherHomeScreen';
import CursoEstudiantesScreen, {
  EstudianteDetalleScreen,
} from '../app/screens/CursoEstudiantesScreen';
import EstudianteLeccionScreen from '../app/screens/EstudianteLeccionScreen';
import { navigationOptions } from '../config/theme';
import LogoutButton from '../shared/components/LogoutButton';

const Stack = createNativeStackNavigator();
export default function TeacherNavigator() {
  return (
    <Stack.Navigator screenOptions={{ ...navigationOptions, headerRight: () => <LogoutButton /> }}>
      <Stack.Screen
        name="Docente"
        component={TeacherHomeScreen}
        options={{ title: 'FisiLab · Panel docente' }}
      />
      <Stack.Screen
        name="CursoEstudiantes"
        component={CursoEstudiantesScreen}
        options={{ title: 'Estudiantes y avance' }}
      />
      <Stack.Screen
        name="EstudianteDetalle"
        component={EstudianteDetalleScreen}
        options={{ title: 'Detalle del estudiante' }}
      />
      <Stack.Screen
        name="EstudianteLeccion"
        component={EstudianteLeccionScreen}
        options={{ title: 'Reporte por lección' }}
      />
    </Stack.Navigator>
  );
}
