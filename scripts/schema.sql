SET XACT_ABORT ON;
BEGIN TRAN;
IF OBJECT_ID(N'dbo.WL_Users', N'U') IS NULL BEGIN
  CREATE TABLE dbo.WL_Users (
    id int IDENTITY PRIMARY KEY, username nvarchar(64) NOT NULL UNIQUE,
    name nvarchar(100) NOT NULL, passwordHash varchar(161) NOT NULL,
    role varchar(16) NOT NULL CHECK (role IN ('admin','manager','employee'))
  );
  CREATE TABLE dbo.WL_Sessions (
    tokenHash char(64) PRIMARY KEY, userId int NOT NULL REFERENCES dbo.WL_Users(id),
    expiresAt datetime2 NOT NULL
  );
  CREATE INDEX IX_WL_Sessions_Expiry ON dbo.WL_Sessions(expiresAt);
  CREATE TABLE dbo.WL_Projects (
    id int IDENTITY PRIMARY KEY, name nvarchar(120) NOT NULL UNIQUE,
    managerId int NOT NULL REFERENCES dbo.WL_Users(id)
  );
  CREATE TABLE dbo.WL_Members (
    projectId int NOT NULL REFERENCES dbo.WL_Projects(id), userId int NOT NULL REFERENCES dbo.WL_Users(id),
    PRIMARY KEY (projectId, userId)
  );
  CREATE TABLE dbo.WL_Topics (
    id int IDENTITY PRIMARY KEY, projectId int NOT NULL REFERENCES dbo.WL_Projects(id),
    name nvarchar(120) NOT NULL, UNIQUE(projectId,name)
  );
  CREATE TABLE dbo.WL_Tasks (
    id int IDENTITY PRIMARY KEY, topicId int NOT NULL REFERENCES dbo.WL_Topics(id),
    title nvarchar(160) NOT NULL, description nvarchar(2000) NOT NULL,
    assigneeId int NOT NULL REFERENCES dbo.WL_Users(id), creatorId int NOT NULL REFERENCES dbo.WL_Users(id),
    priority varchar(10) NOT NULL CHECK (priority IN ('normal','high','urgent')),
    dueDate date NOT NULL, completedAt datetime2 NULL
  );
  CREATE INDEX IX_WL_Tasks_Assignee ON dbo.WL_Tasks(assigneeId,completedAt,dueDate);
  CREATE TABLE dbo.WL_Work (
    id int IDENTITY PRIMARY KEY, userId int NOT NULL REFERENCES dbo.WL_Users(id),
    startedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(), endedAt datetime2 NULL,
    submitted bit NOT NULL DEFAULT 0, workDate date NULL,
    topicId int NULL REFERENCES dbo.WL_Topics(id), taskId int NULL REFERENCES dbo.WL_Tasks(id),
    description nvarchar(2000) NULL, requester nvarchar(100) NULL, urgent bit NOT NULL DEFAULT 0,
    CHECK (submitted=0 OR (endedAt IS NOT NULL AND topicId IS NOT NULL AND workDate IS NOT NULL))
  );
  CREATE UNIQUE INDEX UX_WL_Work_Open ON dbo.WL_Work(userId) WHERE submitted=0;
  CREATE INDEX IX_WL_Work_Report ON dbo.WL_Work(workDate,userId) WHERE submitted=1;
END;
COMMIT;
