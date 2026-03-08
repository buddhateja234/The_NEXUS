package com.gamehub.dto;

import lombok.Data;
import lombok.AllArgsConstructor;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class GroupDTO {
    private String id;
    private String groupCode;
    private String name;
    private String description;
    private Integer memberCount;
    private Boolean isAdmin;
    private Boolean isMember;
    private String theme;
}
