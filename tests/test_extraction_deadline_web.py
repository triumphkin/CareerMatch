"""Exercise the real spawn deadline without a provider or database connection."""

import errno
import os
import socket
from pathlib import Path
from time import sleep

import pytest

from app.services.web_execution import ExecutionFailure, run_child


def deny_network():
    def refuse(*_args, **_kwargs):
        raise OSError(errno.EACCES, "outbound network disabled for this fixture")

    socket.socket.connect = refuse
    socket.socket.connect_ex = refuse


def slow_extraction(sender, marker, phase):
    deny_network()
    sender.send(("progress", (os.getpid(), phase)))
    sleep(20)
    Path(marker).write_text("late output")
    sender.send(("result", "late"))


def crashing_extraction(sender):
    deny_network()
    raise RuntimeError("private résumé text")


def test_child_failure_keeps_private_input_out_of_tracebacks(capfd):
    with pytest.raises(ExecutionFailure) as failure:
        run_child(crashing_extraction, (), 7)
    assert failure.value.code == "worker_interrupted"
    assert "private résumé text" not in capfd.readouterr().err


@pytest.mark.parametrize("phase", ["parse", "provider"])
def test_spawn_deadline_reaps_child(tmp_path, phase):
    marker = tmp_path / "late.txt"
    observed = []
    with pytest.raises(ExecutionFailure) as failure:
        run_child(slow_extraction, (str(marker), phase), 7, on_progress=observed.append)
    assert failure.value.code == "deadline_exceeded"
    assert len(observed) == 1 and observed[0][1] == phase
    with pytest.raises(ProcessLookupError):
        os.kill(observed[0][0], 0)
    assert not marker.exists()
