"""Linux skill transactions. All mutations are relative to pinned directory descriptors."""
import contextlib
import ctypes
import errno
import fcntl
import json
import os
import re
import shutil
import stat
import sys
import uuid

DIRECTORY = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW
PRIVATE = ".dsh-skill-manager"
MARKER = ".dsh-skill-owner.json"
SEGMENT = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}\Z")
COMPONENT = re.compile(r"[A-Za-z0-9_.@+ -]{1,180}\Z")
HASH = re.compile(r"[0-9a-f]{64}\Z")
NO_REPLACE, EXCHANGE = 1, 2


class Rejected(Exception):
    def __init__(self, code, message):
        self.code = code
        super().__init__(message)


def require(condition, message, code="invalid"):
    if not condition:
        raise Rejected(code, message)


@contextlib.contextmanager
def directory(parent, name, create=False):
    if create:
        try:
            os.mkdir(name, 0o700, dir_fd=parent)
            os.fsync(parent)
        except FileExistsError:
            pass
    fd = os.open(name, DIRECTORY, dir_fd=parent)
    try:
        yield fd
    finally:
        os.close(fd)


def identity(parent, name):
    try:
        item = os.stat(name, dir_fd=parent, follow_symlinks=False)
    except FileNotFoundError:
        return None
    return [item.st_dev, item.st_ino] if stat.S_ISDIR(item.st_mode) else False


def rename(srcfd, src, dstfd, dst, flag):
    libc = ctypes.CDLL(None, use_errno=True)
    result = libc.renameat2(srcfd, os.fsencode(src), dstfd, os.fsencode(dst), flag)
    if result != 0:
        err = ctypes.get_errno()
        raise OSError(err, os.strerror(err))


def read_json(parent, name, fallback):
    try:
        fd = os.open(name, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW, dir_fd=parent)
    except FileNotFoundError:
        return fallback
    with os.fdopen(fd) as stream:
        item = os.fstat(fd)
        require(stat.S_ISREG(item.st_mode) and item.st_nlink == 1 and item.st_size <= 8 << 20,
                "Invalid skill manager metadata.", "conflict")
        return json.load(stream)


def write_json(parent, name, value):
    temp = "write-" + uuid.uuid4().hex
    try:
        fd = os.open(temp, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600, dir_fd=parent)
        with os.fdopen(fd, "w") as stream:
            json.dump(value, stream)
            stream.flush()
            os.fsync(fd)
        os.replace(temp, name, src_dir_fd=parent, dst_dir_fd=parent)
        os.fsync(parent)
    finally:
        with contextlib.suppress(FileNotFoundError):
            os.unlink(temp, dir_fd=parent)


def snapshot(stage, files):
    require(isinstance(files, list) and 0 < len(files) <= 512, "Invalid snapshot file count.")
    total, manifest = 0, None
    for entry in files:
        require(isinstance(entry, dict) and set(entry) == {"path", "contents"},
                "Only regular snapshot files are supported.")
        path, contents = entry["path"], entry["contents"]
        require(isinstance(path, str) and isinstance(contents, str), "Invalid snapshot entry.")
        parts = path.split("/")
        require(parts[0] != MARKER, "Snapshot uses a reserved metadata name.")
        require(len(parts) <= 24 and all(COMPONENT.fullmatch(p) and p not in {".", ".."}
                for p in parts), "Unsafe snapshot path.")
        data = contents.encode("utf8")
        total += len(data)
        require(total <= 16 << 20 and len(data) <= 8 << 20, "Snapshot exceeds file size limit.")
        with contextlib.ExitStack() as stack:
            parent = stage
            for part in parts[:-1]:
                parent = stack.enter_context(directory(parent, part, create=True))
            fd = os.open(parts[-1], os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW | os.O_WRONLY,
                         0o600, dir_fd=parent)
            with os.fdopen(fd, "wb") as stream:
                stream.write(data)
                stream.flush()
                os.fsync(fd)
            os.fsync(parent)
        if path == "SKILL.md":
            manifest = contents
    require(manifest is not None, "The snapshot is missing SKILL.md.")
    text = manifest.replace("\r\n", "\n")
    front = re.match(r"^---\n(.+?)\n---(?:\n|$)", text, re.S)
    require(front and re.search(r"^name:[ \t]*\S", front[1], re.M)
            and re.search(r"^description:[ \t]*\S", front[1], re.M),
            "SKILL.md requires name and description frontmatter.")


def check_tree(fd):
    for name in os.listdir(fd):
        info = os.stat(name, dir_fd=fd, follow_symlinks=False)
        if stat.S_ISDIR(info.st_mode):
            require(info.st_dev == os.fstat(fd).st_dev, "Mounted skill subtree.", "conflict")
            with directory(fd, name) as child:
                check_tree(child)
        else:
            require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1,
                    "Skill contains a link or special file.", "conflict")


def row(root, name, record):
    actual = identity(root, name)
    status = "missing" if actual is None else "conflict"
    if actual == record["identity"]:
        with directory(root, name) as fd:
            if read_json(fd, MARKER, None) != record["owner"]:
                return {"skillId": name, "source": record["source"], "hash": record["hash"], "status": "conflict"}
            try:
                attr = os.stat("SKILL.md", dir_fd=fd, follow_symlinks=False)
                status = "installed" if stat.S_ISREG(attr.st_mode) else "conflict"
            except FileNotFoundError:
                status = "missing"
    return {"skillId": name, "source": record["source"], "hash": record["hash"], "status": status}


def finish(root, state, records, txn):
    """Resolve a committed rename or an uncommitted intent on process restart."""
    name, stage, old, new = (txn[key] for key in ("name", "stage", "old", "new"))
    require(SEGMENT.fullmatch(name) and re.fullmatch("txn-[0-9a-f]{32}", stage),
            "Invalid transaction metadata.", "conflict")
    actual = identity(root, name)
    old_id = txn["oldIdentity"]
    new_id = new["identity"] if new else None
    staged_id = identity(state, stage)

    if actual == new_id:
        replacement, disposable = new, old_id
    elif actual == old_id:
        replacement, disposable = old, new_id
    else:
        raise Rejected("conflict", "Skill changed during a transaction. Preserve files for review.")
    if staged_id is not None and staged_id != disposable:
        raise Rejected("conflict", "Staging directory changed. Preserve files for review.")

    if replacement:
        records[name] = replacement
    else:
        records.pop(name, None)
    write_json(state, "registry.json", records)
    if staged_id is not None:
        shutil.rmtree(stage, dir_fd=state)
    os.unlink("transaction.json", dir_fd=state)
    os.fsync(state)


def operate(root, state, action, data):
    records = read_json(state, "registry.json", {})
    require(isinstance(records, dict) and all(SEGMENT.fullmatch(name) for name in records),
            "Invalid registry keys.", "conflict")
    intent = read_json(state, "transaction.json", None)
    if intent is not None:
        finish(root, state, records, intent)
    if action == "list":
        return [row(root, name, records[name]) for name in sorted(records)]
    require(action in {"install", "update", "uninstall"}, "Unknown action.")
    name, source = data.get("skillId"), data.get("source")
    require(isinstance(name, str) and SEGMENT.fullmatch(name), "Invalid skill ID.")
    record = records.get(name)
    current = identity(root, name)
    if current is not None:
        require(record and current == record["identity"], "Target is unmanaged or replaced.", "conflict")
    if action != "install":
        require(record, "This skill is not managed.", "missing")
    if record:
        require(source in (None, record["source"]), "Source differs from installed skill.", "conflict")
        require(data.get("confirmed") is True, "Explicit confirmation is required.", "confirmation")
        require(record["hash"] == data.get("expectedHash"), "Installed revision changed.", "conflict")
    if current is not None:
        with directory(root, name) as managed:
            require(read_json(managed, MARKER, None) == record["owner"],
                    "Target ownership has changed.", "conflict")
            check_tree(managed)
    if action == "uninstall" and current is None:
        del records[name]
        write_json(state, "registry.json", records)
        return {"removed": True}

    stage = "txn-" + uuid.uuid4().hex
    new, journaled = None, False
    try:
        if action != "uninstall":
            require(isinstance(source, str) and len(source.split("/")) == 2 and
                    all(SEGMENT.fullmatch(p) for p in source.split("/")), "Invalid skill source.")
            digest = data.get("hash")
            require(isinstance(digest, str) and HASH.fullmatch(digest), "Invalid content hash.")
            os.mkdir(stage, 0o700, dir_fd=state)
            with directory(state, stage) as staging:
                snapshot(staging, data.get("files"))
                owner = uuid.uuid4().hex
                write_json(staging, MARKER, owner)
                new = {"source": source, "hash": digest, "owner": owner,
                       "identity": [os.fstat(staging).st_dev, os.fstat(staging).st_ino]}
        txn = {"name": name, "stage": stage, "old": record, "oldIdentity": current, "new": new}
        require(identity(root, name) == current, "Target changed during staging.", "conflict")
        write_json(state, "transaction.json", txn)
        journaled = True
        if action == "uninstall":
            rename(root, name, state, stage, NO_REPLACE)
        else:
            rename(state, stage, root, name, EXCHANGE if current is not None else NO_REPLACE)
        # If a foreign directory replaced the approved target at the rename boundary,
        # restore it. Never recursively clean up a directory without its expected identity.
        if current is not None and identity(state, stage) != current:
            if action == "uninstall":
                rename(state, stage, root, name, NO_REPLACE)
            else:
                rename(state, stage, root, name, EXCHANGE)
            raise Rejected("conflict", "Target changed during commit.")
        os.fsync(root)
        finish(root, state, records, txn)
        return {"removed": True} if new is None else row(root, name, new)
    finally:
        if not journaled and identity(state, stage):
            shutil.rmtree(stage, dir_fd=state)


def run(request):
    path = request["root"]
    require(os.path.isabs(path) and path == os.path.normpath(path) and path != "/",
            "Invalid skills root.")
    parts = path.strip("/").split("/")
    with contextlib.ExitStack() as stack:
        root = stack.enter_context(directory(None, "/"))
        for pos, part in enumerate(parts):
            root = stack.enter_context(directory(root, part, create=pos == len(parts) - 1))
        state = stack.enter_context(directory(root, PRIVATE, create=True))
        fcntl.flock(state, fcntl.LOCK_EX)
        return operate(root, state, request["action"], request["payload"])


if __name__ == "__main__":
    try:
        print(json.dumps({"value": run(json.load(sys.stdin))}))
    except Rejected as error:
        print(json.dumps({"error": {"code": error.code, "message": str(error)}}))
    except (OSError, ValueError, KeyError, TypeError) as error:
        code = "conflict" if isinstance(error, OSError) and error.errno in (
            errno.ENOTDIR, errno.ELOOP, errno.EEXIST) else "io"
        print(json.dumps({"error": {"code": code, "message": "Skill storage failed: " + str(error)}}))
