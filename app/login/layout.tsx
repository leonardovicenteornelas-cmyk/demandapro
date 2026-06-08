import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Login',
  description: 'Acesse o DemandaPro com seu CPF e senha.',
};

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
