import db from './db.js';

/**
 * Signs a user up to volunteer for a project. Signing up twice is not an error:
 * the (user_id, project_id) primary key plus ON CONFLICT DO NOTHING keeps one row.
 * @param {number} userId
 * @param {number} projectId
 * @returns {Promise<boolean>} true if a new sign-up was added, false if it already existed.
 * @throws {Error} With code 23503 if the user or project does not exist.
 */
const addVolunteer = async (userId, projectId) => {
    const query = `
        INSERT INTO project_volunteers (user_id, project_id)
        VALUES ($1, $2)
        ON CONFLICT (user_id, project_id) DO NOTHING;
    `;
    const result = await db.query(query, [userId, projectId]);
    return result.rowCount === 1;
};

/**
 * Removes a user's sign-up for a project.
 * @param {number} userId
 * @param {number} projectId
 * @returns {Promise<boolean>} true if a sign-up was removed, false if there was none.
 */
const removeVolunteer = async (userId, projectId) => {
    const query = `
        DELETE FROM project_volunteers
        WHERE user_id = $1 AND project_id = $2;
    `;
    const result = await db.query(query, [userId, projectId]);
    return result.rowCount === 1;
};

/**
 * Checks whether a user has signed up for a project (drives the project page's button).
 * @param {number} userId
 * @param {number} projectId
 * @returns {Promise<boolean>}
 */
const isVolunteering = async (userId, projectId) => {
    const query = `
        SELECT EXISTS (
            SELECT 1 FROM project_volunteers
            WHERE user_id = $1 AND project_id = $2
        ) AS volunteering;
    `;
    const result = await db.query(query, [userId, projectId]);
    return result.rows[0].volunteering;
};

/**
 * Every project a user has signed up for, soonest first, with its organization's name.
 * @param {number} userId
 * @returns {Promise<Object[]>} project_id, title, location, project_date (formatted),
 *                              organization_id, organization_name
 */
const getProjectsByVolunteer = async (userId) => {
    const query = `
        SELECT p.project_id, p.title, p.location,
               to_char(p.project_date, 'FMMon FMDD, YYYY') AS project_date,
               o.organization_id, o.name AS organization_name
        FROM project_volunteers pv
        JOIN projects p ON p.project_id = pv.project_id
        JOIN organization o ON o.organization_id = p.organization_id
        WHERE pv.user_id = $1
        ORDER BY p.project_date ASC NULLS LAST, p.project_id ASC;
    `;
    const result = await db.query(query, [userId]);
    return result.rows;
};

export { addVolunteer, removeVolunteer, isVolunteering, getProjectsByVolunteer };
