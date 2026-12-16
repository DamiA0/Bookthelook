import { createBrowserRouter, Link, RouterProvider } from 'react-router';
import Layout from './components/Layout';
import Book from './pages/Book';
import Confirmation from './pages/Confirmation';
import Home from './pages/Home';
import Services from './pages/Services';
import Gallery from './pages/Gallery';
import AdminLogin from './pages/admin/Login';
import AuthForm from './pages/account/AuthForm';
import MyBookings from './pages/account/MyBookings';
import Dashboard from './pages/admin/Dashboard';

function NotFound() {
  return <div className="wrap section narrow center"><h1>Page not found</h1><Link className="btn" to="/">Go home</Link></div>;
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/services', element: <Services /> },
      { path: '/gallery', element: <Gallery /> },
      { path: '/book', element: <Book /> },
      { path: '/booking/:id', element: <Confirmation /> },
      { path: '/account', element: <MyBookings /> },
      { path: '/account/login', element: <AuthForm key="login" mode="login" /> },
      { path: '/account/signup', element: <AuthForm key="signup" mode="signup" /> },
      { path: '/admin/login', element: <AdminLogin /> },
      { path: '/admin', element: <Dashboard /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
