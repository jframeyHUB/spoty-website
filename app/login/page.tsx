import { Suspense } from 'react';
import LoginForm from './LoginForm';
import FloatingVotes from '@/components/FloatingVotes';

export const metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <div className="auth-wrap">
      <FloatingVotes />
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
