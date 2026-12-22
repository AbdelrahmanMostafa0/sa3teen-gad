import { Github, Globe, Mail } from "lucide-react";

const LINKS = [
  { href: "https://github.com/AbdelrahmanMostafa0", label: "GitHub", Icon: Github },
  { href: "https://abdelrahmanmostafa.com/", label: "الموقع الشخصي", Icon: Globe },
  { href: "mailto:abdelrahmanmostafa.developer@gmail.com", label: "الإيميل", Icon: Mail },
];

const Footer = () => (
  <footer className="flex items-center justify-between gap-4 border-t-[1.5px] bg-background px-5 py-2 text-sm sm:px-8">
    <p>ساعتين شاي وكوباية جد وكله هيبقى تمام</p>
    <ul className="flex">
      {LINKS.map(({ href, label, Icon }) => (
        <li key={href}>
          <a
            href={href}
            aria-label={label}
            {...(href.startsWith("http") && {
              target: "_blank",
              rel: "noopener noreferrer",
            })}
            className="grid size-11 place-items-center rounded-full hover:bg-muted"
          >
            <Icon size={19} />
          </a>
        </li>
      ))}
    </ul>
  </footer>
);

export default Footer;
