import Button from './Button';

// Conserva el nombre usado por pantallas antiguas y delega los estilos al botón compartido.
export default function ActionButton(props) {
  return <Button {...props} />;
}
