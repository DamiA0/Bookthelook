import { NavLink } from 'react-router';

// Lets people choose who they are signing in as. Each option has its own page,
// because customers and staff use separate logins and separate session cookies.
export default function SignInSwitch() {
  return (
    <nav className="who" aria-label="Sign in as">
      <NavLink to="/account/login" replace>Customer</NavLink>
      <NavLink to="/admin/login" replace>Studio staff</NavLink>
    </nav>
  );
}
