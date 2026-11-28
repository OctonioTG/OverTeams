import { redirect } from 'next/navigation';
import { loginActivo } from '@/server/config';

export default function Inicio() {
  redirect(loginActivo() ? '/dashboard' : '/demo');
}
