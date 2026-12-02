import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import auth from '../../../server/auth.cjs';
import database from '../../../server/store.cjs';
import GamePage from '../../../components/game/GamePage';
import './game.css';
import '../../../components/training/appearance-theme.css';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const metadata = { title: 'TQ en directo · Te Quiero', robots: { index: false } };

export default async function Directo({ params, searchParams }) {
  const [{ path = [] }, query, requestHeaders] = await Promise.all([params, searchParams, headers()]);
  if (path.length === 1 && path[0] === 'unirse') redirect('/directo');
  const request = { headers: requestHeaders, remoteAddress: requestHeaders.get('x-tq-peer-address') || '' };
  const { data: { user } } = await auth.handleAuth({
    method: 'GET', parts: ['me'], request, store: database.store
  });

  if (!user) {
    const search = new URLSearchParams();
    for (const [key, values] of Object.entries(query ?? {})) {
      for (const value of Array.isArray(values) ? values : [values]) search.append(key, value);
    }
    const pathname = ['/directo', ...path.map(encodeURIComponent)].join('/');
    const destination = search.size ? pathname + '?' + search.toString() : pathname;
    redirect('/acceso?next=' + encodeURIComponent(destination));
  }

  return <GamePage key={[user.id, ...path].join('/')} path={path} user={user} />;
}
