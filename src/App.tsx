import { createBrowserRouter, Link, RouterProvider } from 'react-router';
import Layout from './components/Layout';
import Book from './pages/Book';
import Confirmation from './pages/Confirmation';
import Home from './pages/Home';
import Services from './pages/Services';

function NotFound() {
  return <div className="wrap section narrow center"><h1>Page not found</h1><Link className="btn" to="/">Go home</Link></div>;
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/services', element: <Services /> },
      { path: '/book', element: <Book /> },
      { path: '/booking/:id', element: <Confirmation /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
