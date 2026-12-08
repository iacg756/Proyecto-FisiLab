// Tema compartido de FisiLab. Validar la paleta con el equipo.
export const colors = {
  primary: '#2563EB',
  primaryPressed: '#1D4ED8',
  background: '#F3F6FC',
  surface: '#FFFFFF',
  text: '#111827',
  textSecondary: '#4B5563',
  border: '#CBD5E1',
  onPrimary: '#FFFFFF',
  disabledBackground: '#E5E7EB',
  disabledText: '#4B5563',
  error: '#B91C1C',
};

export const typography = {
  title: 24,
  subtitle: 20,
  body: 16,
  button: 16,
  caption: 16,
  weights: {
    regular: '400',
    medium: '500',
    bold: '700',
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
};

export const navigationOptions = {
  headerStyle: { backgroundColor: colors.surface },
  headerTintColor: colors.primary,
  headerTitleStyle: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: typography.weights.bold,
    flexShrink: 1,
  },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.background },
};
