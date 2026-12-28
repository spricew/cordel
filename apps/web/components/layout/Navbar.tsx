import Link from 'next/link';

const NAV_LINKS = [
  { label: 'Nosotros', href: '/#nosotros' },
  { label: 'Legal', href: '/#legal' },
  { label: 'Políticas', href: '/#politicas' },
] as const;

type NavbarVariant = 'default' | 'overlay';

interface NavbarProps {
  variant?: NavbarVariant;
}

const NAVBAR_VARIANTS: Record<NavbarVariant, { header: string; nav: string; link: string }> = {
  default: {
    header: '',
    nav: 'flex h-12 w-full items-center justify-between px-4 sm:px-6',
    link: 'whitespace-nowrap text-muted transition-colors hover:text-primary',
  },
  overlay: {
    header: 'relative z-20',
    nav: 'mx-auto flex h-12 w-full max-w-[90rem] items-center justify-between px-4 sm:px-8 lg:px-10 xl:px-14',
    link: 'whitespace-nowrap text-primary/80 transition-colors hover:text-primary',
  },
};

export function Navbar({ variant = 'default' }: NavbarProps) {
  const styles = NAVBAR_VARIANTS[variant];

  return (
    <header className={styles.header}>
      <nav aria-label="Principal" className={styles.nav}>
        <Link
          href="/"
          className="rounded-sm text-headline-md text-primary transition-colors hover:text-action"
        >
          Cordel
        </Link>

        <ul className="flex items-center gap-x-4 text-label-md sm:gap-x-gutter sm:text-label-lg">
          {NAV_LINKS.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className={styles.link}>
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
