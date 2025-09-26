import { redirect } from 'next/navigation';

export default function Home() {
  // Redirect homepage to your external domain
  redirect('https://index.innoxai.com/');
}
