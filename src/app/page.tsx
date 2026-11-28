import { redirect } from 'next/navigation';
import { loginActivo } from '@/server/config';

export const dynamic = 'force-dynamic';

export default function Inicio() {
  redirect(loginActivo() ? '/dashboard' : '/demo');
}
