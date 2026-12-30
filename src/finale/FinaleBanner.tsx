import { Link } from "react-router-dom";
import { FINALE, FINALE_URL } from "./config";
import { CrownIcon } from "./icons";
import { useFinaleReady } from "./useFinale";
import styles from "./FinaleBanner.module.css";

/** Home page entry to watch the season finale again. */
export function FinaleBanner() {
  if (!useFinaleReady()) return null;
  return (
    <Link to={FINALE_URL} className={styles.banner}>
      <CrownIcon className={styles.crown} />
      <span>
        <strong>Saisonfinale {FINALE.season}</strong>
        Nochmal ansehen
      </span>
    </Link>
  );
}
