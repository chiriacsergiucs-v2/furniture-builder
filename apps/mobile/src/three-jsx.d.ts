// The 3D view's elements (<mesh>, <ambientLight>). The package adds them to whichever copy of the
// React types it resolves, which here is not the copy this app is checked against.
import type { ThreeElements } from '@react-three/fiber/native';

declare module 'react' {
  namespace JSX {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface IntrinsicElements extends ThreeElements {}
  }
}
