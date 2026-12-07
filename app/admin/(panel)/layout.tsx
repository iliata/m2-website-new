import { ShellFrame } from "@/components/admin/ShellFrame";
import { adminText, roleLabel } from "@/content/admin";
import { signInAs, signOut } from "@/lib/admin/actions";
import { requirePage } from "@/lib/admin/guard";
import { navFor } from "@/lib/admin/permissions";

/** Обвивката: менюто по роля (§4), служителят, превключвателят на ролите (само разработчески вход) */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { user, store } = await requirePage(null, "layout");
  const staff = (await store.staff.list()).filter((s) => s.active);

  const account = (
    <div className="ad-account">
      <p className="ad-account-who">
        <span className="ad-account-name">{user.name}</span>
        <span className="ad-muted">{roleLabel[user.role]}</span>
      </p>
      <form action={signInAs} className="ad-switch">
        <label htmlFor="ad-switch-user" className="ad-label">
          {adminText.switchRole}
        </label>
        <div className="ad-switch-row">
          <select id="ad-switch-user" name="userId" defaultValue={user.id} className="ad-select">
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {roleLabel[s.role]}
              </option>
            ))}
          </select>
          <button type="submit" className="ad-btn ad-btn-quiet">
            {adminText.switchRoleButton}
          </button>
        </div>
      </form>
      <form action={signOut}>
        <button type="submit" className="ad-link-btn">
          {adminText.signOut}
        </button>
      </form>
    </div>
  );

  return (
    <ShellFrame nav={navFor(user.role)} account={account} roleText={roleLabel[user.role]}>
      {children}
    </ShellFrame>
  );
}
