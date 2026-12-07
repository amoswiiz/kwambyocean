<?php
declare(strict_types=1);

header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
$storage = getenv('KWAMBY_DATA_DIR') ?: '';
$mode = $_GET['view'] ?? '';
$imageTypes = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];

if ($mode === 'units') {
    header('Content-Type: application/json; charset=utf-8');
    $units = [];
    $files = $storage === '' ? [] : (glob($storage . '/unit-*/listing.json') ?: []);
    foreach ($files as $file) {
        $unit = json_decode(file_get_contents($file), true);
        if (is_array($unit)) {
            $units[] = $unit;
        }
    }
    echo json_encode($units, JSON_THROW_ON_ERROR);
    exit;
}

if ($mode === 'photo') {
    $photo = $_GET['file'] ?? '';
    if ($storage !== '' && is_string($photo)
        && preg_match('~^unit-[a-z0-9-]+-[a-f0-9]{12}/[1-8]\.(jpg|png|webp)$~D', $photo, $match)
        && is_file($storage . '/' . $photo)) {
        header('Content-Type: ' . array_search($match[1], $imageTypes, true));
        readfile($storage . '/' . $photo);
    } else {
        http_response_code(404);
    }
    exit;
}

$passwordHash = getenv('KWAMBY_ADMIN_HASH') ?: '';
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
$error = '';
$fields = [
    'title' => ['Unit name', 100], 'type' => ['Unit type', 60],
    'summary' => ['Short summary', 180], 'description' => ['Description', 4000],
    'bedrooms' => ['Bedrooms', 30], 'beds' => ['Beds', 30],
    'bathrooms' => ['Bathrooms', 30], 'guests' => ['Maximum guests', 30],
    'price' => ['Nightly rate (include currency)', 60], 'minimumStay' => ['Minimum stay', 60],
    'amenities' => ['Amenities (comma-separated)', 500], 'airbnbUrl' => ['Airbnb URL', 500],
];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (empty($_POST) && empty($_FILES) && !empty($_SERVER['CONTENT_LENGTH'])) {
        $error = 'The upload exceeded the server request limit. Choose smaller photos.';
    } elseif (!is_string($_POST['csrf'] ?? null) || !hash_equals($_SESSION['csrf'], $_POST['csrf'])) {
        http_response_code(403);
        $error = 'The form expired. Reload the page and try again.';
    } elseif (empty($_SESSION['admin'])) {
        $password = $_POST['password'] ?? '';
        if (is_string($password) && password_verify($password, $passwordHash)) {
            session_regenerate_id(true);
            $_SESSION['admin'] = true;
            header('Location: listings.php', true, 303);
            exit;
        }
        $error = 'Incorrect password.';
    } elseif (isset($_POST['logout'])) {
        session_destroy();
        header('Location: listings.php', true, 303);
        exit;
    } else {
        $stage = null;
        try {
            $unit = [];
            foreach ($fields as $name => [$label, $limit]) {
                $value = $_POST[$name] ?? '';
                if (!is_string($value) || strlen($value) > $limit * 4 || !preg_match('//u', $value)) {
                    throw new InvalidArgumentException("Invalid value for $label.");
                }
                $unit[$name] = trim($value);
            }
            if ($unit['title'] === '' || $unit['type'] === '' || $unit['summary'] === '' || $unit['description'] === '') {
                throw new InvalidArgumentException('Enter a name, type, summary and description.');
            }
            $url = $unit['airbnbUrl'];
            if ($url !== '' && (!filter_var($url, FILTER_VALIDATE_URL) || parse_url($url, PHP_URL_SCHEME) !== 'https')) {
                throw new InvalidArgumentException('Enter a valid HTTPS link.');
            }
            $unit['amenities'] = array_values(array_filter(array_map('trim', explode(',', $unit['amenities']))));
            $unit['audience'] = array_values(array_intersect(['couples', 'families', 'work'], (array) ($_POST['audience'] ?? [])));
            $slug = trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($unit['title'])), '-');
            $unit['slug'] = 'unit-' . (rtrim(substr($slug, 0, 60), '-') ?: 'stay') . '-' . bin2hex(random_bytes(6));
            $photos = $_FILES['photos'] ?? [];
            $errors = $photos['error'] ?? [];
            if (!is_array($errors) || count($errors) < 1 || count($errors) > 8) {
                throw new InvalidArgumentException('Choose between one and eight photos.');
            }
            $stage = $storage . '/.upload-' . $unit['slug'];
            if (!mkdir($stage, 0700)) {
                throw new RuntimeException('Unable to prepare photo storage.');
            }
            $unit['photos'] = [];
            $mime = new finfo(FILEINFO_MIME_TYPE);
            foreach ($errors as $index => $status) {
                $source = $photos['tmp_name'][$index];
                if ($status !== UPLOAD_ERR_OK || !is_uploaded_file($source) || $photos['size'][$index] > 5 * 1024 * 1024) {
                    throw new InvalidArgumentException('Each photo must upload successfully and be 5 MB or smaller.');
                }
                $type = $mime->file($source);
                $dimensions = @getimagesize($source);
                if (!isset($imageTypes[$type]) || !$dimensions || $dimensions['mime'] !== $type) {
                    throw new InvalidArgumentException('Use JPEG, PNG or WebP photos.');
                }
                $number = count($unit['photos']) + 1;
                $filename = $number . '.' . $imageTypes[$type];
                if (!move_uploaded_file($source, $stage . '/' . $filename)) {
                    throw new RuntimeException('Unable to store the photo.');
                }
                $unit['photos'][] = [
                    'src' => 'listings.php?view=photo&file=' . $unit['slug'] . '/' . $filename,
                    'alt' => $unit['title'] . ', photo ' . $number,
                    'category' => 'Photo ' . $number,
                ];
            }
            $json = json_encode($unit, JSON_THROW_ON_ERROR);
            if (file_put_contents($stage . '/listing.json', $json) !== strlen($json)
                || !rename($stage, $storage . '/' . $unit['slug'])) {
                throw new RuntimeException('Unable to publish the listing.');
            }
            $_SESSION['published'] = $unit['slug'];
            header('Location: listings.php', true, 303);
            exit;
        } catch (InvalidArgumentException $exception) {
            $error = $exception->getMessage();
        } catch (Throwable $exception) {
            error_log($exception->getMessage());
            $error = 'Unable to save the listing. Check the server configuration and try again.';
        }
        if ($stage !== null && is_dir($stage)) {
            foreach (glob($stage . '/*') ?: [] as $file) {
                unlink($file);
            }
            rmdir($stage);
        }
    }
}

function escape(string $value): string {
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

$published = $_SESSION['published'] ?? '';
unset($_SESSION['published']);
?>
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Manage units | Kwamby Ocean Paradise</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
<main class="container section-pad listing-admin">
  <a href="./#stays">View website</a>
  <h1>Manage units</h1>
  <?php if ($error !== ''): ?><p role="alert"><?= escape($error) ?></p><?php endif; ?>
  <?php if ($published !== ''): ?><p role="status">Unit published. <a href="<?= escape($published) ?>">View listing</a></p><?php endif; ?>
  <form method="post" enctype="multipart/form-data">
    <input type="hidden" name="csrf" value="<?= escape($_SESSION['csrf']) ?>">
    <?php if (empty($_SESSION['admin'])): ?>
      <label>Password <input type="password" name="password" autocomplete="current-password" required></label>
      <button class="button button-dark">Sign in</button>
    <?php else: ?>
      <?php foreach ($fields as $name => [$label, $limit]): ?>
        <?php $required = in_array($name, ['title', 'type', 'summary', 'description'], true); ?>
        <?php $value = is_string($_POST[$name] ?? null) ? $_POST[$name] : ''; ?>
        <label><?= escape($label) ?>
          <?php if ($name === 'description'): ?>
            <textarea name="description" rows="6" maxlength="<?= $limit ?>" required><?= escape($value) ?></textarea>
          <?php else: ?>
            <input name="<?= $name ?>" type="<?= $name === 'airbnbUrl' ? 'url' : 'text' ?>" value="<?= escape($value) ?>" maxlength="<?= $limit ?>" <?= $required ? 'required' : '' ?>>
          <?php endif; ?>
        </label>
      <?php endforeach; ?>
      <fieldset>
        <legend>Suitable for</legend>
        <?php foreach (['couples' => 'Couples', 'families' => 'Families', 'work' => 'Work trips'] as $key => $label): ?>
          <label><input type="checkbox" name="audience[]" value="<?= $key ?>" <?= in_array($key, (array) ($_POST['audience'] ?? []), true) ? 'checked' : '' ?>> <?= $label ?></label>
        <?php endforeach; ?>
      </fieldset>
      <label>Photos (1–8 JPEG, PNG or WebP files, up to 5 MB each)
        <input type="file" name="photos[]" accept="image/jpeg,image/png,image/webp" multiple required>
      </label>
      <button class="button button-dark">Publish unit</button>
    <?php endif; ?>
  </form>
  <?php if (!empty($_SESSION['admin'])): ?>
    <form method="post">
      <input type="hidden" name="csrf" value="<?= escape($_SESSION['csrf']) ?>">
      <button class="button button-dark" name="logout" value="1">Sign out</button>
    </form>
  <?php endif; ?>
</main>
</body>
</html>
