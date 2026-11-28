import { SignUp } from '@clerk/nextjs';
import { Suspense } from 'react';
import { PantallaAcceso } from '@/components/PantallaAcceso';

export default function Registro() {
  return (
    <PantallaAcceso>
      <Suspense>
        <SignUp signInUrl="/entrar" fallbackRedirectUrl="/dashboard" />
      </Suspense>
    </PantallaAcceso>
  );
}
