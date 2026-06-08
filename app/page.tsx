import { redirect } from 'next/navigation';

// Root page redirects to login
// The middleware will handle further redirects based on user role
export default function HomePage() {
  redirect('/login');
}
