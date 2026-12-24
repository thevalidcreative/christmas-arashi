"""The hero at nearly three times the size of the game sprite, for the menu and the end screens."""
from multiprocessing import Pool
from figures import NINJA, ninja, figure
from paint import pack

DENSITY = 8


def render(job):
    i, p = job
    return f'idle{i}', figure(p, NINJA, density=DENSITY)


if __name__ == '__main__':
    poses = ninja()['idle']
    with Pool(4) as pool:
        pack(dict(pool.map(render, list(enumerate(poses)))), 'ui/hero', 2048, 84)
