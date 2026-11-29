import db from './db.js';

/**
 * Next upcoming projects with their organization's name.
 * @param {number} [limit=5]
 * @returns {Promise<Object[]>} project_id, title, location, project_date (formatted),
 *                              organization_id, organization_name
 */
const getUpcomingProjects = async (limit = 5) => {
    const query = `
        SELECT p.project_id, p.title, p.location,
               to_char(p.project_date, 'FMMon FMDD, YYYY') AS project_date,
               o.organization_id, o.name AS organization_name
        FROM projects p
        JOIN organization o ON o.organization_id = p.organization_id
        WHERE p.project_date >= CURRENT_DATE
        ORDER BY p.project_date ASC, p.project_id ASC
        LIMIT $1;
    `;
    const result = await db.query(query, [limit]);
    return result.rows;
};

/**
 * One project with its organization's name.
 * project_date is display-formatted; project_date_iso (YYYY-MM-DD) is for form inputs.
 * @param {number} id - project_id
 * @returns {Promise<Object|null>}
 */
const getProjectDetails = async (id) => {
    const query = `
        SELECT p.project_id, p.title, p.description, p.location,
               to_char(p.project_date, 'FMMon FMDD, YYYY') AS project_date,
               to_char(p.project_date, 'YYYY-MM-DD') AS project_date_iso,
               o.organization_id, o.name AS organization_name
        FROM projects p
        JOIN organization o ON o.organization_id = p.organization_id
        WHERE p.project_id = $1;
    `;
    const result = await db.query(query, [id]);
    return result.rows[0] ?? null;
};

/**
 * All projects for one organization, soonest first.
 * @param {number} organizationId
 * @returns {Promise<Object[]>} project_id, title, location, project_date
 */
const getProjectsByOrganizationId = async (organizationId) => {
    const query = `
        SELECT project_id, title, location,
               to_char(project_date, 'FMMon FMDD, YYYY') AS project_date
        FROM projects
        WHERE organization_id = $1
        ORDER BY projects.project_date ASC, project_id ASC;
    `;
    const result = await db.query(query, [organizationId]);
    return result.rows;
};

/**
 * All projects in one category (via the project_categories junction table).
 * @param {number} categoryId
 * @returns {Promise<Object[]>} project_id, title, location, project_date
 */
const getProjectsByCategoryId = async (categoryId) => {
    const query = `
        SELECT p.project_id, p.title, p.location,
               to_char(p.project_date, 'FMMon FMDD, YYYY') AS project_date
        FROM projects p
        JOIN project_categories pc ON pc.project_id = p.project_id
        WHERE pc.category_id = $1
        ORDER BY p.project_date ASC, p.project_id ASC;
    `;
    const result = await db.query(query, [categoryId]);
    return result.rows;
};

/**
 * Inserts a new service project.
 * @param {{title: string, description: string, location: string, project_date: string, organization_id: number}} values - Already validated.
 * @returns {Promise<{project_id: number, title: string}>} The created project.
 * @throws {Error} With code 23503 if organization_id does not exist.
 */
const createProject = async ({ title, description, location, project_date, organization_id }) => {
    const query = `
        INSERT INTO projects (organization_id, title, description, location, project_date)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING project_id, title;
    `;
    const result = await db.query(query, [organization_id, title, description, location, project_date]);
    return result.rows[0];
};

/**
 * Updates a service project.
 * @param {number} id - The project_id to update.
 * @param {{title: string, description: string, location: string, project_date: string, organization_id: number}} values - Already validated.
 * @returns {Promise<{project_id: number, title: string}|null>} The updated project, or null if not found.
 * @throws {Error} With code 23503 if organization_id does not exist.
 */
const updateProject = async (id, { title, description, location, project_date, organization_id }) => {
    const query = `
        UPDATE projects
        SET organization_id = $1, title = $2, description = $3, location = $4, project_date = $5
        WHERE project_id = $6
        RETURNING project_id, title;
    `;
    const result = await db.query(query, [organization_id, title, description, location, project_date, id]);
    return result.rows[0] ?? null;
};

/**
 * Replaces the set of categories assigned to a project.
 * One SQL statement, so PostgreSQL applies it all-or-nothing: the data-modifying CTE removes
 * categories that were unticked, and the INSERT adds the ticked ones. If any category_id does
 * not exist, the foreign key fails and nothing changes. An empty list clears all categories.
 * @param {number} projectId
 * @param {number[]} categoryIds - Already validated positive integers; duplicates are ignored.
 * @returns {Promise<void>}
 * @throws {Error} With code 23503 if the project or any category does not exist.
 */
const setProjectCategories = async (projectId, categoryIds) => {
    const query = `
        WITH removed AS (
            DELETE FROM project_categories
            WHERE project_id = $1 AND category_id <> ALL($2::int[])
        )
        INSERT INTO project_categories (project_id, category_id)
        SELECT $1, category_id FROM unnest($2::int[]) AS category_id
        ON CONFLICT (project_id, category_id) DO NOTHING;
    `;
    await db.query(query, [projectId, [...new Set(categoryIds)]]);
};

export {
    getUpcomingProjects,
    getProjectDetails,
    getProjectsByOrganizationId,
    getProjectsByCategoryId,
    createProject,
    updateProject,
    setProjectCategories
};