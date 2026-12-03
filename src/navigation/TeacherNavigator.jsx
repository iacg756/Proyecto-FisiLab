import { createNativeStackNavigator } from '@react-navigation/native-stack';
import TeacherHomeScreen from '../app/screens/TeacherHomeScreen';
import CursoEstudiantesScreen, {
  EstudianteDetalleScreen,
} from '../app/screens/CursoEstudiantesScreen';
import LogoutButton from '../shared/components/LogoutButton';

const Stack = createNativeStackNavigator();
export default function TeacherNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerRight: () => <LogoutButton /> }}>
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
    </Stack.Navigator>
  );
}
