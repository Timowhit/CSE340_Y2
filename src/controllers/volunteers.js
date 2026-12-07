import { addVolunteer, removeVolunteer } from '../models/volunteers.js';
import { getProjectDetails } from '../models/projects.js';
import { parseId } from './parseId.js';

const FOREIGN_KEY_VIOLATION = '23503'; // PostgreSQL error code

/**
 * Where to go after a sign-up change. The form says where it came from, but only these
 * two places are allowed, so a tampered field can never redirect off the site.
 */
const redirectAfterChange = (req, res, projectId) => {
    const target = req.body?.return_to === 'dashboard' ? '/dashboard' : `/project/${projectId}`;
    res.redirect(target);
};

/** POST /project/:id/volunteer — signs the logged-in user up for the project. */
const processVolunteer = async (req, res, next) => {
    try {
        const projectId = parseId(req.params.id);
        const project = projectId === null ? null : await getProjectDetails(projectId);
        if (!project) return next(); // 404

        try {
            const added = await addVolunteer(req.session.user.id, projectId);
            req.session.flash = added
                ? `Thank you! You are now volunteering for "${project.title}".`
                : `You are already volunteering for "${project.title}".`;
        } catch (err) {
            // The project was deleted between loading it and signing up.
            if (err.code !== FOREIGN_KEY_VIOLATION) throw err;
            return next();
        }

        redirectAfterChange(req, res, projectId);
    } catch (err) {
        next(err);
    }
};

/** POST /project/:id/unvolunteer — removes the logged-in user's sign-up for the project. */
const processUnvolunteer = async (req, res, next) => {
    try {
        const projectId = parseId(req.params.id);
        if (projectId === null) return next();

        // Removing works even if the project was deleted (the cascade already did it),
        // so this does not 404 on a missing project; it just reports what happened.
        const project = await getProjectDetails(projectId);
        const removed = await removeVolunteer(req.session.user.id, projectId);
        const name = project ? `"${project.title}"` : 'that project';

        req.session.flash = removed
            ? `You are no longer volunteering for ${name}.`
            : `You were not signed up for ${name}.`;

        if (!project) return res.redirect('/dashboard');
        redirectAfterChange(req, res, projectId);
    } catch (err) {
        next(err);
    }
};

export { processVolunteer, processUnvolunteer };
