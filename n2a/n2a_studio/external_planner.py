"""Compatibility entrypoint; implementation belongs to n2a_orchestrator."""
import sys
from n2a_orchestrator import external_planner as _implementation

if __name__ == '__main__':
    _implementation.main()
else:
    sys.modules[__name__] = _implementation
