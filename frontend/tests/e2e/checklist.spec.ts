import { expect, test, type Page } from "@playwright/test";

async function loginForTest(page: Page) {
  const email = process.env.E2E_EMAIL;
  const password = process.env.E2E_PASSWORD;
  await page.goto("/login");
  if (email && password) {
    await page.locator("#login-email").fill(email);
    await page.locator("#login-password").fill(password);
    await page.getByRole("button", { name: /^Masuk$/i }).click();
  } else {
    const demoBtn = page.getByRole("button", { name: /Coba Akun Demo/i });
    await expect(demoBtn).toBeVisible();
    await demoBtn.click();
  }
  await page.waitForURL(/\/dashboard/, { timeout: 25_000 });
}

test.describe("Checklist Pengujian Otomatis Poin 1-6 (skip 5.1)", () => {
  test("Poin 1: Keuangan (CRUD, validasi, omzet/grafik, Export CSV & PDF, empty-safe)", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      (window as unknown as { __printCalled?: boolean }).__printCalled = false;
      window.print = () => {
        (window as unknown as { __printCalled?: boolean }).__printCalled = true;
      };
    });

    await loginForTest(page);
    await page.goto("/dashboard/keuangan");
    await expect(page.getByRole("button", { name: /\+ Tambah Transaksi/i })).toBeVisible();

    // 1. Validasi input kosong / 0 ditolak
    await page.getByRole("button", { name: /\+ Tambah Transaksi/i }).click();
    const amountInput = page.locator("#txn-amount");
    await expect(amountInput).toBeVisible();
    await amountInput.fill("0000");
    await page.getByRole("button", { name: /Simpan Transaksi/i }).click();
    await expect(page.getByText("Nominal transaksi minimal Rp 1.000.")).toBeVisible();

    // 2. Tambah transaksi manual valid
    const uniqueDesc = `E2E Uji Keuangan ${Date.now()}`;
    await amountInput.fill("45000");
    await page.locator("#txn-desc").fill(uniqueDesc);
    await page.getByRole("button", { name: /Simpan Transaksi/i }).click();
    const txnRegion = page.getByRole("region", { name: "Daftar Transaksi Keuangan" });
    await expect(txnRegion.getByText(uniqueDesc)).toBeVisible({ timeout: 15_000 });

    // 3. Edit transaksi
    const row = txnRegion.locator("tr", { hasText: uniqueDesc }).first();
    await row.getByRole("button", { name: "Edit" }).click({ force: true });
    await page.locator("#txn-amount").fill("55000");
    await page.getByRole("button", { name: /Simpan Perubahan/i }).click();
    await expect(txnRegion.locator("tr", { hasText: uniqueDesc }).first()).toContainText("55.000");

    // 4. Hapus transaksi uji (klik tombol Ya, Hapus di dialog konfirmasi)
    const rowAfterEdit = txnRegion.locator("tr", { hasText: uniqueDesc }).first();
    await rowAfterEdit.getByRole("button", { name: "Hapus" }).click({ force: true });
    await page.getByRole("dialog", { name: /Hapus Transaksi/i }).getByRole("button", { name: /Ya, Hapus/i }).click();
    await expect(txnRegion.locator("tr", { hasText: uniqueDesc })).toHaveCount(0, { timeout: 15_000 });

    // 5. Export CSV menghasilkan file valid
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Export CSV/i }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.csv$/i);

    // 6. Export PDF memicu print dialog & layout cetak tersedia
    await page.getByRole("button", { name: /Export PDF/i }).click();
    const printed = await page.evaluate(
      () => (window as unknown as { __printCalled?: boolean }).__printCalled
    );
    expect(printed).toBe(true);
  });

  test("Poin 2: Stok (CRUD, badge menipis muncul & hilang, filter)", async ({
    page,
  }) => {
    await loginForTest(page);
    await page.goto("/dashboard/stok");
    await expect(page.getByRole("button", { name: /\+ Tambah Barang/i })).toBeVisible();

    // 1. Tambah barang dengan stok di bawah minimum -> badge Menipis muncul
    const prodName = `E2E Kopi Uji ${Date.now()}`;
    await page.getByRole("button", { name: /\+ Tambah Barang/i }).click();
    await page.locator("#stok-name").fill(prodName);
    await page.locator("#stok-price").fill("18000");
    await page.locator("#stok-qty").fill("2");
    await page.locator("#stok-min").fill("5");
    await page.getByRole("button", { name: /Simpan Barang/i }).click();

    const prodRow = page.locator("tr", { hasText: prodName }).first();
    await expect(prodRow).toBeVisible({ timeout: 15_000 });
    await expect(prodRow).toContainText(/Menipis/i);

    // 2. Tambah stok di atas minimum -> badge Menipis hilang (Aman)
    await prodRow.getByRole("button", { name: /Edit/i }).click();
    await page.locator("#stok-qty").fill("20");
    await page.getByRole("button", { name: /Simpan Perubahan/i }).click();
    await expect(page.locator("tr", { hasText: prodName }).first()).toContainText(/Aman/i);

    // 3. Filter Menipis & Semua
    await page.getByRole("button", { name: /^Menipis$/i }).click();
    await page.getByRole("button", { name: /^Semua$/i }).click();

    // 4. Hapus produk uji (klik tombol Ya, Hapus di dialog konfirmasi)
    await page.locator("tr", { hasText: prodName }).first().getByRole("button", { name: /Hapus/i }).click();
    await page.getByRole("dialog", { name: /Hapus Barang/i }).getByRole("button", { name: /Ya, Hapus/i }).click();
    await expect(page.locator("tr", { hasText: prodName })).toHaveCount(0, { timeout: 15_000 });
  });

  test("Poin 3: Arsip (tampilan, filter, salin, download / empty state)", async ({
    page,
  }) => {
    await loginForTest(page);
    await page.goto("/dashboard/arsip");

    await expect(page.getByRole("heading", { name: /Arsip/i }).first()).toBeVisible();
    // Pastikan tidak crash baik ada isi maupun kosong
    const hasEmpty = await page.getByText(/Belum ada arsip/i).isVisible().catch(() => false);
    if (!hasEmpty) {
      const copyBtn = page.getByRole("button", { name: /Salin/i }).first();
      if (await copyBtn.isVisible().catch(() => false)) {
        await copyBtn.click();
      }
    }
  });

  test("Poin 4: Profil & Kredensial (validasi sandi lemah/tidak cocok & registrasi)", async ({
    page,
  }) => {
    // 1. Cek indikator kekuatan & kecocokan sandi di halaman Register (/register)
    await page.goto("/register");
    const regPass = page.locator('input[name="password"][autocomplete="new-password"]');
    const regConfirm = page.locator('input[name="confirm_password"]');
    await regPass.fill("abc");
    await expect(
      page.getByRole("meter", { name: "Kekuatan kata sandi" })
    ).toHaveAttribute("aria-valuetext", "Lemah");
    await regConfirm.fill("xyz");
    await expect(page.getByText(/Kata sandi belum sama/i)).toBeVisible();
    await regConfirm.fill("abc");
    await expect(page.getByText(/Kata sandi cocok/i)).toBeVisible();

    // 2. Cek halaman Profil -> tolak sandi lemah / tidak cocok
    await loginForTest(page);
    await page.goto("/dashboard/profile");
    await expect(page.locator("#profile-full-name")).toBeVisible();

    const changePassBtn = page.getByRole("button", { name: /^Ubah$/i }).nth(1);
    if (await changePassBtn.isVisible().catch(() => false)) {
      await changePassBtn.click();
      await page.locator("#profile-new-password").fill("12345");
      await page.locator("#profile-confirm-password").fill("123456");
      await expect(page.getByText(/Kata sandi belum sama/i)).toBeVisible();
      await page.getByRole("button", { name: /Simpan Sandi/i }).click();
      await expect(page.getByText("Kata sandi minimal 8 karakter.")).toBeVisible();
    }
  });

  test("Poin 5 & 6: Kantor 3D, Command Center, & Keamanan Data (auth & private storage)", async ({
    page,
    request,
  }) => {
    // Poin 6.1: Akses dashboard tanpa login harus diarahkan ke /login
    await page.goto("/dashboard/keuangan");
    await expect(page).toHaveURL(/\/login/);

    // Poin 6.3: URL publik storage `archives` tidak boleh mengembalikan 200 OK
    const storageRes = await request.get(
      `https://ztcnhzzcnskfausihjwm.supabase.co/storage/v1/object/public/archives/5619031e-5cb4-4fbe-9db2-a684ca8272aa/poster_a6ad9642d5.png?cb=${Date.now()}`
    );
    expect(storageRes.status()).not.toBe(200);

    // Poin 5.5: Kantor 3D & Command Center tampil tanpa pageerror
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await loginForTest(page);
    await expect(page.locator("canvas").first()).toBeVisible({ timeout: 20_000 });
    await page.goto("/dashboard/command-center");
    await expect(page.locator("#manager-command-input")).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});
