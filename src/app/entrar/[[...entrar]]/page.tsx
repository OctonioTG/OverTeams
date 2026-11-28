import { SignIn } from '@clerk/nextjs';
import { Suspense } from 'react';
import { PantallaAcceso } from '@/components/PantallaAcceso';

export default function Entrar() {
  return (
    <PantallaAcceso>
      <Suspense>
        <SignIn signUpUrl="/registro" fallbackRedirectUrl="/dashboard" />
      </Suspense>
    </PantallaAcceso>
  );
}
