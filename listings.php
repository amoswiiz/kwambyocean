<?php
declare(strict_types=1);

/*
 * Kwamby Ocean Paradise listings.
 *
 * Public endpoints (no sign-in):
 *   listings.php?view=units                 JSON list of published units
 *   listings.php?view=photo&u=ID&p=PID&s=l  A unit photo (s=l large, s=s small)
 *
 * Everything else is the password-protected admin area for adding and editing units.
 *
 * Server configuration (environment of the PHP process):
 *   KWAMBY_DATA_DIR    absolute path to a writable folder outside the web root
 *   KWAMBY_ADMIN_HASH  password_hash() of the main admin password (signs in with no email)
 *   KWAMBY_ADMINS_FILE optional JSON {"email": "password_hash()"} of named accounts;
 *                      defaults to admins.json in the folder above KWAMBY_DATA_DIR
 */

header('X-Content-Type-Options: nosniff');

const PHOTO_LIMIT = 40;
const PHOTO_SIZES = ['l' => [1600, 82], 's' => [640, 78]];
const PHOTO_CATEGORIES = ['Living room', 'Bedrooms', 'Bathrooms', 'Kitchen & dining', 'Balcony & views', 'Pool & building', 'Other'];
const AMENITIES = [
    'Wi-Fi', 'Air conditioning', 'Ceiling fans', 'Swimming pool', 'Sea view', 'Balcony', 'Smart TV',
    'Fully equipped kitchen', 'Kitchenette', 'Fridge', 'Microwave', 'Gas cooker', 'Oven', 'Water dispenser',
    'Dining area', 'Wardrobe', 'Hot shower', 'En-suite bathroom', 'Towels & linen', 'Parking', 'Lift',
    '24/7 security', 'Backup power', 'Housekeeping', 'Workspace',
];
const AUDIENCES = ['couples' => 'Couples', 'families' => 'Families', 'work' => 'Work trips'];
const RESERVED_SLUGS = ['index', 'unit', 'listings', 'styles', 'script', 'units', 'admin', 'assets', 'stays', 'about', 'location', 'contact'];

$storage = rtrim((string) (getenv('KWAMBY_DATA_DIR') ?: ''), '/\\');
$view = $_GET['view'] ?? '';

/* ---------- storage helpers ---------- */

function valid_id(mixed $id): bool
{
    return is_string($id) && preg_match('/^[a-f0-9]{10}$/D', $id) === 1;
}

function unit_dir(string $storage, string $id): string
{
    return $storage . '/' . $id;
}

function load_unit(string $storage, mixed $id): ?array
{
    if ($storage === '' || !valid_id($id)) {
        return null;
    }
    $file = unit_dir($storage, $id) . '/listing.json';
    if (!is_file($file)) {
        return null;
    }
    $unit = json_decode((string) file_get_contents($file), true);
    return is_array($unit) ? $unit : null;
}

function all_units(string $storage): array
{
    $units = [];
    foreach ($storage === '' ? [] : (glob($storage . '/*/listing.json') ?: []) as $file) {
        $unit = json_decode((string) file_get_contents($file), true);
        if (is_array($unit) && valid_id($unit['id'] ?? null)) {
            $units[] = $unit;
        }
    }
    usort($units, fn ($a, $b) => [$a['order'] ?? 0, $a['created'] ?? ''] <=> [$b['order'] ?? 0, $b['created'] ?? '']);
    return $units;
}

function save_unit(string $storage, array $unit): void
{
    $dir = unit_dir($storage, $unit['id']);
    if (!is_dir($dir) && !mkdir($dir . '/photos', 0750, true)) {
        throw new RuntimeException('Unable to create the unit folder.');
    }
    $unit['updated'] = gmdate('c');
    $json = json_encode($unit, JSON_THROW_ON_ERROR | JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $tmp = $dir . '/.listing.json.' . bin2hex(random_bytes(4));
    if (file_put_contents($tmp, $json) !== strlen($json) || !rename($tmp, $dir . '/listing.json')) {
        @unlink($tmp);
        throw new RuntimeException('Unable to save the unit.');
    }
}

function delete_tree(string $dir): void
{
    foreach (array_diff(scandir($dir) ?: [], ['.', '..']) as $name) {
        $path = $dir . '/' . $name;
        is_dir($path) && !is_link($path) ? delete_tree($path) : unlink($path);
    }
    rmdir($dir);
}

function photo_url(string $id, string $pid, string $size): string
{
    return 'listings.php?view=photo&u=' . $id . '&p=' . $pid . '&s=' . $size;
}

function public_unit(array $unit): array
{
    $public = $unit;
    unset($public['status'], $public['order'], $public['created'], $public['updated']);
    $public['photos'] = array_map(fn ($photo) => [
        'src' => photo_url($unit['id'], (string) $photo['id'], 'l'),
        'thumb' => photo_url($unit['id'], (string) $photo['id'], 's'),
        'category' => $photo['category'],
        'alt' => $unit['title'] . ' – ' . strtolower($photo['category']),
    ], $unit['photos']);
    return $public;
}

function slugify(string $text): string
{
    $slug = trim((string) preg_replace('/[^a-z0-9]+/', '-', strtolower($text)), '-');
    return rtrim(substr($slug, 0, 80), '-');
}

/* ---------- images ---------- */

function store_photo(string $source, string $dir): string
{
    $info = @getimagesize($source);
    $types = [IMAGETYPE_JPEG => 'imagecreatefromjpeg', IMAGETYPE_PNG => 'imagecreatefrompng', IMAGETYPE_WEBP => 'imagecreatefromwebp'];
    if (!$info || !isset($types[$info[2]])) {
        throw new InvalidArgumentException('Use JPEG, PNG or WebP photos.');
    }
    if ($info[0] * $info[1] > 40_000_000) {
        throw new InvalidArgumentException('That photo is too large. Use a photo under 40 megapixels.');
    }
    $image = $types[$info[2]]($source);
    if (!$image) {
        throw new InvalidArgumentException('That photo could not be read.');
    }
    if ($info[2] === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
        $orientation = (int) ((@exif_read_data($source))['Orientation'] ?? 1);
        $rotations = [3 => 180, 6 => -90, 8 => 90];
        if (isset($rotations[$orientation])) {
            $image = imagerotate($image, $rotations[$orientation], 0);
        }
    }
    $width = imagesx($image);
    $height = imagesy($image);
    $pid = bin2hex(random_bytes(6));
    foreach (PHOTO_SIZES as $size => [$max, $quality]) {
        $scale = min(1, $max / max($width, $height));
        $w = max(1, (int) round($width * $scale));
        $h = max(1, (int) round($height * $scale));
        $out = imagecreatetruecolor($w, $h);
        imagefill($out, 0, 0, imagecolorallocate($out, 255, 255, 255));
        imagecopyresampled($out, $image, 0, 0, 0, 0, $w, $h, $width, $height);
        imageinterlace($out, true);
        if (!imagejpeg($out, "$dir/$pid-$size.jpg", $quality)) {
            throw new RuntimeException('Unable to store the photo.');
        }
    }
    return $pid;
}

/* ---------- public endpoints ---------- */

if ($view === 'units') {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-cache');
    $units = array_filter(all_units($storage), fn ($unit) => ($unit['status'] ?? '') === 'published' && $unit['photos']);
    echo json_encode(array_map('public_unit', array_values($units)), JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

if ($view === 'photo') {
    $id = $_GET['u'] ?? '';
    $pid = $_GET['p'] ?? '';
    $size = $_GET['s'] ?? 'l';
    $file = ($storage !== '' && valid_id($id) && is_string($pid) && preg_match('/^[a-f0-9]{12}$/D', $pid) && isset(PHOTO_SIZES[$size]))
        ? unit_dir($storage, $id) . "/photos/$pid-$size.jpg" : '';
    if ($file === '' || !is_file($file)) {
        http_response_code(404);
        exit;
    }
    header('Content-Type: image/jpeg');
    header('Content-Length: ' . filesize($file));
    header('Cache-Control: public, max-age=31536000, immutable');
    readfile($file);
    exit;
}

/* ---------- admin area ---------- */

header('Cache-Control: no-store');
header('X-Frame-Options: DENY');
$passwordHash = (string) (getenv('KWAMBY_ADMIN_HASH') ?: '');
if ($passwordHash === '' || $storage === '' || !is_dir($storage) || !is_writable($storage)) {
    http_response_code(503);
    exit('Listing administration has not been configured.');
}

if (!session_start([
    'cookie_httponly' => true,
    'cookie_secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    'cookie_samesite' => 'Strict',
    'use_strict_mode' => true,
])) {
    http_response_code(503);
    exit('The administrator session is unavailable.');
}
$_SESSION['csrf'] ??= bin2hex(random_bytes(32));
$signedIn = !empty($_SESSION['admin']);
$accountsFile = (string) (getenv('KWAMBY_ADMINS_FILE') ?: dirname($storage) . '/admins.json');

// Named accounts: lower-case email => password hash.
function admin_accounts(string $file): array
{
    $accounts = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;
    return is_array($accounts) ? array_change_key_case($accounts) : [];
}
$error = '';
$notice = $_SESSION['notice'] ?? '';
unset($_SESSION['notice']);

function redirect(string $query = ''): never
{
    header('Location: listings.php' . ($query === '' ? '' : '?' . $query), true, 303);
    exit;
}

function json_reply(array $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
    exit;
}

function text_field(string $name, string $label, int $limit, bool $required = false): string
{
    $value = $_POST[$name] ?? '';
    if (!is_string($value) || mb_strlen($value) > $limit || !preg_match('//u', $value)) {
        throw new InvalidArgumentException("$label is too long or invalid (maximum $limit characters).");
    }
    $value = trim(str_replace("\r\n", "\n", $value));
    if ($required && $value === '') {
        throw new InvalidArgumentException("Enter the $label.");
    }
    return $value;
}

function number_field(string $name, string $label, int $max): ?int
{
    $value = trim((string) ($_POST[$name] ?? ''));
    if ($value === '') {
        return null;
    }
    $value = str_replace([',', ' '], '', $value);
    if (!ctype_digit($value) || (int) $value > $max) {
        throw new InvalidArgumentException("$label must be a whole number up to " . number_format($max) . '.');
    }
    return (int) $value;
}

function list_field(string $value, string $separator, int $max): array
{
    $items = array_values(array_unique(array_filter(array_map('trim', explode($separator, $value)), 'strlen')));
    return array_slice($items, 0, $max);
}

$postedAction = $_SERVER['REQUEST_METHOD'] === 'POST' ? (string) ($_POST['action'] ?? '') : '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $isJson = $postedAction === 'upload_photo';
    if (empty($_POST) && empty($_FILES) && !empty($_SERVER['CONTENT_LENGTH'])) {
        $isJson ? json_reply(['error' => 'That photo is larger than the server allows.'], 413) : null;
        $error = 'The upload exceeded the server request limit. Choose smaller photos.';
    } elseif (!is_string($_POST['csrf'] ?? null) || !hash_equals($_SESSION['csrf'], $_POST['csrf'])) {
        $isJson ? json_reply(['error' => 'Your session expired. Reload the page and try again.'], 403) : null;
        http_response_code(403);
        $error = 'The form expired. Reload the page and try again.';
    } elseif (!$signedIn) {
        $password = $_POST['password'] ?? '';
        $email = is_string($_POST['email'] ?? null) ? strtolower(trim($_POST['email'])) : '';
        if ($isJson) {
            json_reply(['error' => 'Sign in again to upload photos.'], 401);
        }
        // An email signs in to that account; no email uses the main admin password.
        $hash = $email === '' ? $passwordHash : (string) (admin_accounts($accountsFile)[$email] ?? '');
        if (is_string($password) && $hash !== '' && password_verify($password, $hash)) {
            session_regenerate_id(true);
            $_SESSION['admin'] = $email === '' ? 'admin' : $email;
            redirect();
        }
        usleep(400_000);
        $error = 'Incorrect email or password.';
    } elseif ($postedAction === 'logout') {
        session_destroy();
        redirect();
    } elseif ($postedAction === 'upload_photo') {
        $unit = load_unit($storage, $_POST['unit'] ?? null);
        if (!$unit) {
            json_reply(['error' => 'Unit not found.'], 404);
        }
        $file = $_FILES['photo'] ?? null;
        if (!is_array($file) || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'])) {
            json_reply(['error' => 'The photo did not upload. Try again.'], 400);
        }
        if (count($unit['photos']) >= PHOTO_LIMIT) {
            json_reply(['error' => 'This unit already has ' . PHOTO_LIMIT . ' photos. Delete some first.'], 400);
        }
        $category = in_array($_POST['category'] ?? '', PHOTO_CATEGORIES, true) ? $_POST['category'] : 'Other';
        try {
            $pid = store_photo($file['tmp_name'], unit_dir($storage, $unit['id']) . '/photos');
        } catch (InvalidArgumentException $exception) {
            json_reply(['error' => $exception->getMessage()], 400);
        }
        // Re-read in case another upload finished meanwhile.
        $unit = load_unit($storage, $unit['id']);
        $unit['photos'][] = ['id' => $pid, 'category' => $category];
        save_unit($storage, $unit);
        json_reply(['id' => $pid, 'category' => $category, 'thumb' => photo_url($unit['id'], $pid, 's')]);
    } elseif ($postedAction === 'delete_unit') {
        $unit = load_unit($storage, $_POST['unit'] ?? null);
        if ($unit && ($_POST['confirm'] ?? '') === 'yes') {
            delete_tree(unit_dir($storage, $unit['id']));
            $_SESSION['notice'] = '“' . $unit['title'] . '” was deleted.';
            redirect();
        }
        $error = 'Tick the confirmation box to delete this unit.';
    } elseif ($postedAction === 'move') {
        $units = all_units($storage);
        $index = array_search($_POST['unit'] ?? '', array_column($units, 'id'), true);
        $target = $index === false ? false : $index + (($_POST['direction'] ?? '') === 'up' ? -1 : 1);
        if ($index !== false && isset($units[$target])) {
            [$units[$index], $units[$target]] = [$units[$target], $units[$index]];
            foreach ($units as $position => $unit) {
                if (($unit['order'] ?? null) !== $position) {
                    $unit['order'] = $position;
                    save_unit($storage, $unit);
                }
            }
        }
        redirect();
    } elseif ($postedAction === 'save') {
        $existing = load_unit($storage, $_POST['unit'] ?? null);
        try {
            $units = all_units($storage);
            $unit = $existing ?? [
                'id' => bin2hex(random_bytes(5)),
                'created' => gmdate('c'),
                'order' => count($units),
                'photos' => [],
            ];
            $unit['title'] = text_field('title', 'unit name', 100, true);
            $unit['type'] = text_field('type', 'unit type', 60, true);
            $unit['property'] = text_field('property', 'property name', 80) ?: 'Kwamby Ocean Paradise';
            $unit['location'] = text_field('location', 'location', 80) ?: 'Nyali, Mombasa';
            $unit['summary'] = text_field('summary', 'short summary', 200, true);
            $unit['description'] = text_field('description', 'description', 5000, true);
            $unit['price'] = number_field('price', 'Nightly price', 10_000_000);
            $unit['priceNote'] = text_field('priceNote', 'price note', 160);
            $unit['bedrooms'] = number_field('bedrooms', 'Bedrooms', 50);
            $unit['beds'] = number_field('beds', 'Beds', 50);
            $unit['bathrooms'] = number_field('bathrooms', 'Bathrooms', 50);
            $unit['guests'] = number_field('guests', 'Maximum guests', 50);
            $unit['minimumStay'] = text_field('minimumStay', 'minimum stay', 40);
            $unit['sleeping'] = list_field(text_field('sleeping', 'sleeping arrangement', 1500), "\n", 12);
            $unit['highlights'] = list_field(text_field('highlights', 'highlights', 300), ',', 8);
            $unit['goodToKnow'] = list_field(text_field('goodToKnow', 'good to know', 2000), "\n", 12);
            $chosen = array_values(array_intersect(AMENITIES, (array) ($_POST['amenities'] ?? [])));
            $unit['amenities'] = array_values(array_unique([...$chosen, ...list_field(text_field('otherAmenities', 'other amenities', 500), ',', 20)]));
            $unit['audience'] = array_values(array_intersect(array_keys(AUDIENCES), (array) ($_POST['audience'] ?? [])));
            $unit['airbnbUrl'] = text_field('airbnbUrl', 'Airbnb link', 500);
            if ($unit['airbnbUrl'] !== '' && (!filter_var($unit['airbnbUrl'], FILTER_VALIDATE_URL) || parse_url($unit['airbnbUrl'], PHP_URL_SCHEME) !== 'https')) {
                throw new InvalidArgumentException('Enter a valid https:// Airbnb link, or leave it empty.');
            }

            $slug = slugify(text_field('slug', 'web address', 80) ?: $unit['title']);
            if ($slug === '' || in_array($slug, RESERVED_SLUGS, true)) {
                throw new InvalidArgumentException('Choose a different web address.');
            }
            foreach ($units as $other) {
                if ($other['id'] !== $unit['id'] && $other['slug'] === $slug) {
                    throw new InvalidArgumentException("Another unit already uses the web address “{$slug}”.");
                }
            }
            $unit['slug'] = $slug;

            // Photos: new order, categories and deletions from the form.
            // Note: PHP turns all-digit string keys into integers, so cast photo ids back to strings.
            $byId = array_column($unit['photos'], null, 'id');
            $order = array_values(array_filter((array) ($_POST['photo_order'] ?? []), fn ($pid) => is_string($pid) && isset($byId[$pid])));
            $order = array_values(array_unique(array_map('strval', [...$order, ...array_keys($byId)])));
            $delete = (array) ($_POST['photo_delete'] ?? []);
            $categories = (array) ($_POST['photo_category'] ?? []);
            $photos = [];
            foreach ($order as $pid) {
                if (isset($delete[$pid])) {
                    foreach (array_keys(PHOTO_SIZES) as $size) {
                        @unlink(unit_dir($storage, $unit['id']) . "/photos/$pid-$size.jpg");
                    }
                    continue;
                }
                $category = $categories[$pid] ?? $byId[$pid]['category'];
                $photos[] = ['id' => $pid, 'category' => in_array($category, PHOTO_CATEGORIES, true) ? $category : 'Other'];
            }
            $unit['photos'] = $photos;

            $wantsPublished = ($_POST['status'] ?? '') === 'published';
            $unit['status'] = $wantsPublished && $photos ? 'published' : 'hidden';
            save_unit($storage, $unit);
            $_SESSION['notice'] = $wantsPublished && !$photos
                ? 'Saved as hidden. Add at least one photo, then publish.'
                : ($unit['status'] === 'published' ? 'Saved. The unit is live on the website.' : 'Saved. The unit is hidden from the website.');
            redirect('edit=' . $unit['id'] . ($existing ? '' : '#photos'));
        } catch (InvalidArgumentException $exception) {
            $error = $exception->getMessage();
        } catch (Throwable $exception) {
            error_log('kwamby listings: ' . $exception->getMessage());
            $error = 'Unable to save the unit. Check the server configuration and try again.';
        }
    }
}

function e(mixed $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/* Which screen? */
$editing = null;
$screen = 'list';
if ($signedIn && (isset($_GET['new']) || ($postedAction === 'save' && $error !== '' && !valid_id($_POST['unit'] ?? null)))) {
    $screen = 'edit';
} elseif ($signedIn && isset($_GET['edit'])) {
    $editing = load_unit($storage, $_GET['edit']);
    $screen = $editing ? 'edit' : 'list';
    if (!$editing) {
        $error = 'That unit no longer exists.';
    }
} elseif ($signedIn && $postedAction !== '' && valid_id($_POST['unit'] ?? null)) {
    $editing = load_unit($storage, $_POST['unit']);
    $screen = $editing ? 'edit' : 'list';
}

/* Form values: what was just posted (after an error), otherwise the stored unit, otherwise defaults. */
$defaults = [
    'title' => '', 'slug' => '', 'type' => '', 'property' => 'Kwamby Ocean Paradise', 'location' => 'Nyali, Mombasa', 'summary' => '', 'description' => '',
    'price' => '', 'priceNote' => 'Indicative price, subject to change. We confirm the final price for your dates.',
    'bedrooms' => '', 'beds' => '', 'bathrooms' => '', 'guests' => '', 'minimumStay' => '1 night',
    'sleeping' => '', 'highlights' => '', 'goodToKnow' => '', 'otherAmenities' => '', 'airbnbUrl' => '',
    'status' => 'published', 'amenities' => [], 'audience' => [],
];
$form = $defaults;
if ($editing) {
    foreach ($defaults as $key => $_) {
        $value = $editing[$key] ?? $defaults[$key];
        $form[$key] = match ($key) {
            'sleeping', 'goodToKnow' => implode("\n", $value),
            'highlights' => implode(', ', $value),
            default => $value,
        };
    }
    $form['otherAmenities'] = implode(', ', array_diff($editing['amenities'] ?? [], AMENITIES));
}
if ($postedAction === 'save' && $error !== '') {
    foreach ($defaults as $key => $_) {
        if (isset($_POST[$key])) {
            $form[$key] = is_array($defaults[$key]) ? (array) $_POST[$key] : (string) $_POST[$key];
        } elseif (is_array($defaults[$key])) {
            $form[$key] = [];
        }
    }
}
$units = $signedIn && $screen === 'list' ? all_units($storage) : [];
$csrf = e($_SESSION['csrf']);
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title><?= $screen === 'edit' ? ($editing ? 'Edit ' . e($editing['title']) : 'Add a unit') : 'Manage units' ?> | Kwamby Ocean Paradise</title>
  <link rel="stylesheet" href="styles.css?v=202612080200">
  <?php if ($screen === 'edit'): ?><script src="admin.js?v=202612080200" defer></script><?php endif; ?>
</head>
<body class="admin-body">
<header class="admin-header">
  <div class="container admin-header-inner">
    <a class="brand" href="listings.php" aria-label="Manage units">
      <span class="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 42 42" role="presentation"><path d="M5 25c5-5 10 5 16 0s11 5 16 0M5 32c5-5 10 5 16 0s11 5 16 0" /><path d="M21 7v11m-7-4 7 4 7-4" /></svg>
      </span>
      <span class="brand-name">Kwamby <span>Manage units</span></span>
    </a>
    <a class="admin-site-link" href="./" target="_blank" rel="noopener">View website ↗</a>
    <?php if ($signedIn): ?>
      <form method="post" class="admin-logout">
        <input type="hidden" name="csrf" value="<?= $csrf ?>">
        <button class="button button-small button-outline" name="action" value="logout">Sign out</button>
      </form>
    <?php endif; ?>
  </div>
</header>

<main class="container admin-main">
  <?php if ($error !== ''): ?><p class="admin-alert" role="alert"><?= e($error) ?></p><?php endif; ?>
  <?php if ($notice !== ''): ?><p class="admin-notice" role="status"><?= e($notice) ?></p><?php endif; ?>

<?php if (!$signedIn): ?>
  <section class="admin-signin">
    <h1>Sign in</h1>
    <p>Sign in with your email and password to add and edit units.</p>
    <form method="post">
      <input type="hidden" name="csrf" value="<?= $csrf ?>">
      <label>Email <input type="email" name="email" autocomplete="username" autofocus></label>
      <label>Password <input type="password" name="password" autocomplete="current-password" required></label>
      <button class="button button-dark">Sign in</button>
    </form>
  </section>

<?php elseif ($screen === 'list'): ?>
  <div class="admin-title-row">
    <div>
      <h1>Units</h1>
      <p><?= count($units) ?> <?= count($units) === 1 ? 'unit' : 'units' ?> · <?= count(array_filter($units, fn ($u) => $u['status'] === 'published')) ?> live on the website</p>
    </div>
    <a class="button button-dark" href="listings.php?new=1">+ Add a unit</a>
  </div>
  <?php if (!$units): ?>
    <p class="admin-empty">No units yet. Add the first one, and it replaces the example apartments on the home page.</p>
  <?php endif; ?>
  <ul class="admin-units">
    <?php foreach ($units as $i => $unit): ?>
      <li class="admin-unit">
        <a class="admin-unit-photo" href="listings.php?edit=<?= e($unit['id']) ?>">
          <?php if ($unit['photos']): ?><img src="<?= e(photo_url($unit['id'], (string) $unit['photos'][0]['id'], 's')) ?>" alt="" loading="lazy"><?php else: ?><span>No photos</span><?php endif; ?>
        </a>
        <div class="admin-unit-info">
          <span class="admin-status admin-status-<?= e($unit['status']) ?>"><?= $unit['status'] === 'published' ? 'Live' : 'Hidden' ?></span>
          <h2><a href="listings.php?edit=<?= e($unit['id']) ?>"><?= e($unit['title']) ?></a></h2>
          <p><?= e($unit['type']) ?> · <?= $unit['price'] !== null ? 'KES ' . number_format($unit['price']) . ' / night' : 'No price' ?> · <?= count($unit['photos']) ?> photos</p>
        </div>
        <div class="admin-unit-actions">
          <a class="button button-small button-dark" href="listings.php?edit=<?= e($unit['id']) ?>">Edit</a>
          <?php if ($unit['status'] === 'published'): ?><a class="button button-small button-outline" href="<?= e($unit['slug']) ?>" target="_blank" rel="noopener">View ↗</a><?php endif; ?>
          <form method="post">
            <input type="hidden" name="csrf" value="<?= $csrf ?>">
            <input type="hidden" name="action" value="move">
            <input type="hidden" name="unit" value="<?= e($unit['id']) ?>">
            <button class="admin-icon-button" name="direction" value="up" <?= $i === 0 ? 'disabled' : '' ?> aria-label="Move <?= e($unit['title']) ?> up">↑</button>
            <button class="admin-icon-button" name="direction" value="down" <?= $i === count($units) - 1 ? 'disabled' : '' ?> aria-label="Move <?= e($unit['title']) ?> down">↓</button>
          </form>
        </div>
      </li>
    <?php endforeach; ?>
  </ul>

<?php else: ?>
  <p class="admin-back"><a href="listings.php">← All units</a></p>
  <div class="admin-title-row">
    <h1><?= $editing ? e($editing['title']) : 'Add a unit' ?></h1>
    <?php if ($editing && $editing['status'] === 'published'): ?><a class="button button-small button-outline" href="<?= e($editing['slug']) ?>" target="_blank" rel="noopener">View on website ↗</a><?php endif; ?>
  </div>

  <form method="post" class="admin-form" id="unit-form">
    <input type="hidden" name="csrf" value="<?= $csrf ?>">
    <input type="hidden" name="action" value="save">
    <?php if ($editing): ?><input type="hidden" name="unit" value="<?= e($editing['id']) ?>"><?php endif; ?>

    <fieldset class="admin-section">
      <legend>Basics</legend>
      <label class="admin-wide">Unit name <input name="title" value="<?= e($form['title']) ?>" maxlength="100" required placeholder="e.g. Kwamby 2-Bedroom Sea View Apartment"></label>
      <label>Unit type <input name="type" value="<?= e($form['type']) ?>" maxlength="60" required placeholder="e.g. Studio apartment"></label>
      <label>Property / building <input name="property" value="<?= e($form['property']) ?>" maxlength="80" placeholder="e.g. Kwamby Ocean Paradise"></label>
      <label>Area <span class="admin-hint">Used for the area filter on the home page</span> <input name="location" value="<?= e($form['location']) ?>" maxlength="80" placeholder="e.g. Nyali, Mombasa"></label>
      <label class="admin-wide">Short summary <span class="admin-hint">Shown on the home page card. One sentence.</span>
        <input name="summary" value="<?= e($form['summary']) ?>" maxlength="200" required></label>
      <label class="admin-wide">Description <textarea name="description" rows="7" maxlength="5000" required><?= e($form['description']) ?></textarea></label>
      <label class="admin-wide">Highlights <span class="admin-hint">Short tags, comma-separated, e.g. Sea view, Swimming pool, Balcony</span>
        <input name="highlights" value="<?= e($form['highlights']) ?>" maxlength="300"></label>
    </fieldset>

    <fieldset class="admin-section">
      <legend>Price &amp; size</legend>
      <label>Price per night (KES) <input name="price" value="<?= e($form['price']) ?>" inputmode="numeric" placeholder="e.g. 4500"></label>
      <label>Minimum stay <input name="minimumStay" value="<?= e($form['minimumStay']) ?>" maxlength="40"></label>
      <label class="admin-wide">Price note <span class="admin-hint">Shown under the price.</span>
        <input name="priceNote" value="<?= e($form['priceNote']) ?>" maxlength="160"></label>
      <label>Maximum guests <input name="guests" value="<?= e($form['guests']) ?>" inputmode="numeric"></label>
      <label>Bedrooms <span class="admin-hint">0 for a studio</span> <input name="bedrooms" value="<?= e($form['bedrooms']) ?>" inputmode="numeric"></label>
      <label>Beds <input name="beds" value="<?= e($form['beds']) ?>" inputmode="numeric"></label>
      <label>Bathrooms <input name="bathrooms" value="<?= e($form['bathrooms']) ?>" inputmode="numeric"></label>
      <label class="admin-wide">Where guests sleep <span class="admin-hint">One room per line, e.g. “Master bedroom: 1 queen bed, en-suite”</span>
        <textarea name="sleeping" rows="3" maxlength="1500"><?= e($form['sleeping']) ?></textarea></label>
    </fieldset>

    <fieldset class="admin-section">
      <legend>Amenities</legend>
      <div class="admin-checks admin-wide">
        <?php foreach (AMENITIES as $amenity): ?>
          <label><input type="checkbox" name="amenities[]" value="<?= e($amenity) ?>" <?= in_array($amenity, (array) $form['amenities'], true) ? 'checked' : '' ?>> <?= e($amenity) ?></label>
        <?php endforeach; ?>
      </div>
      <label class="admin-wide">Other amenities <span class="admin-hint">Comma-separated</span>
        <input name="otherAmenities" value="<?= e($form['otherAmenities']) ?>" maxlength="500"></label>
      <div class="admin-wide">
        <span class="admin-label">Suitable for</span>
        <div class="admin-checks">
          <?php foreach (AUDIENCES as $key => $label): ?>
            <label><input type="checkbox" name="audience[]" value="<?= $key ?>" <?= in_array($key, (array) $form['audience'], true) ? 'checked' : '' ?>> <?= $label ?></label>
          <?php endforeach; ?>
        </div>
      </div>
    </fieldset>

    <fieldset class="admin-section">
      <legend>More</legend>
      <label class="admin-wide">Good to know <span class="admin-hint">One point per line, e.g. house rules, check-in</span>
        <textarea name="goodToKnow" rows="4" maxlength="2000"><?= e($form['goodToKnow']) ?></textarea></label>
      <label class="admin-wide">Airbnb link <span class="admin-hint">Optional</span>
        <input name="airbnbUrl" type="url" value="<?= e($form['airbnbUrl']) ?>" maxlength="500" placeholder="https://www.airbnb.com/rooms/…"></label>
      <label class="admin-wide">Web address <span class="admin-hint">Leave empty to make one from the unit name</span>
        <span class="admin-slug"><span>kwambyoceanparadise.com/</span><input name="slug" value="<?= e($form['slug']) ?>" maxlength="80" pattern="[a-z0-9-]*"></span></label>
    </fieldset>

    <?php if ($editing): ?>
    <fieldset class="admin-section admin-photos" id="photos">
      <legend>Photos</legend>
      <p class="admin-hint admin-wide">The first photo is the cover. Give each photo a room so guests can browse by room. Up to <?= PHOTO_LIMIT ?> photos; JPEG, PNG or WebP.</p>
      <div class="admin-upload admin-wide">
        <label>Room for new photos
          <select id="upload-category">
            <?php foreach (PHOTO_CATEGORIES as $category): ?><option><?= e($category) ?></option><?php endforeach; ?>
          </select>
        </label>
        <label class="button button-dark admin-upload-button">+ Add photos
          <input type="file" id="photo-files" accept="image/jpeg,image/png,image/webp" multiple hidden
                 data-unit="<?= e($editing['id']) ?>" data-csrf="<?= $csrf ?>" data-limit="<?= PHOTO_LIMIT ?>">
        </label>
        <p class="admin-upload-status" id="upload-status" aria-live="polite"></p>
      </div>
      <ol class="admin-photo-grid admin-wide" id="photo-grid">
        <?php foreach ($editing['photos'] as $photo): ?>
          <li class="admin-photo" data-photo="<?= e($photo['id']) ?>">
            <img src="<?= e(photo_url($editing['id'], (string) $photo['id'], 's')) ?>" alt="" loading="lazy">
            <input type="hidden" name="photo_order[]" value="<?= e($photo['id']) ?>">
            <select name="photo_category[<?= e($photo['id']) ?>]" aria-label="Room">
              <?php foreach (PHOTO_CATEGORIES as $category): ?><option <?= $category === $photo['category'] ? 'selected' : '' ?>><?= e($category) ?></option><?php endforeach; ?>
            </select>
            <div class="admin-photo-tools">
              <button type="button" data-move="first" title="Make cover">★</button>
              <button type="button" data-move="-1" title="Move earlier" aria-label="Move earlier">←</button>
              <button type="button" data-move="1" title="Move later" aria-label="Move later">→</button>
              <label title="Delete when saved"><input type="checkbox" name="photo_delete[<?= e($photo['id']) ?>]" value="1"> Delete</label>
            </div>
          </li>
        <?php endforeach; ?>
      </ol>
      <template id="photo-template">
        <li class="admin-photo" data-photo="">
          <img src="" alt="">
          <input type="hidden" name="photo_order[]" value="">
          <select aria-label="Room">
            <?php foreach (PHOTO_CATEGORIES as $category): ?><option><?= e($category) ?></option><?php endforeach; ?>
          </select>
          <div class="admin-photo-tools">
            <button type="button" data-move="first" title="Make cover">★</button>
            <button type="button" data-move="-1" title="Move earlier" aria-label="Move earlier">←</button>
            <button type="button" data-move="1" title="Move later" aria-label="Move later">→</button>
            <label title="Delete when saved"><input type="checkbox" value="1"> Delete</label>
          </div>
        </li>
      </template>
    </fieldset>
    <?php else: ?>
      <p class="admin-hint">You can add photos after saving the details.</p>
    <?php endif; ?>

    <div class="admin-save-bar">
      <label class="admin-status-choice">
        <select name="status">
          <option value="published" <?= $form['status'] === 'published' ? 'selected' : '' ?>>Live on website</option>
          <option value="hidden" <?= $form['status'] === 'hidden' ? 'selected' : '' ?>>Hidden</option>
        </select>
      </label>
      <button class="button button-dark"><?= $editing ? 'Save changes' : 'Save and add photos →' ?></button>
    </div>
  </form>

  <?php if ($editing): ?>
    <form method="post" class="admin-danger" onsubmit="return confirm('Delete this unit and all its photos? This cannot be undone.');">
      <input type="hidden" name="csrf" value="<?= $csrf ?>">
      <input type="hidden" name="action" value="delete_unit">
      <input type="hidden" name="unit" value="<?= e($editing['id']) ?>">
      <h2>Delete this unit</h2>
      <label><input type="checkbox" name="confirm" value="yes" required> Yes, delete “<?= e($editing['title']) ?>” and all its photos</label>
      <button class="button button-small button-outline">Delete unit</button>
    </form>
  <?php endif; ?>
<?php endif; ?>
</main>
</body>
</html>
